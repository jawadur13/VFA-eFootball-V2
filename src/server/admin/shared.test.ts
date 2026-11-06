import { beforeEach, describe, expect, it, vi } from "vitest";

const reportError = vi.fn();
vi.mock("@/server/observability", () => ({ reportError }));
vi.mock("@/server/rate-limit", () => ({
  rateLimit: () => ({ ok: true, retryAfter: 0 }),
  clientKey: async () => "test",
}));
// Next's own signals carry a digest; the real helper rethrows exactly those.
vi.mock("next/navigation", () => ({
  unstable_rethrow(error: unknown) {
    const digest = (error as { digest?: string } | null)?.digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_")) throw error;
  },
}));

const { guarded, ok, dbFail, dbMessage, GENERIC_ERROR, PERMISSION_ERROR, DUPLICATE_ERROR } = await import("@/server/admin/shared");

beforeEach(() => reportError.mockClear());

describe("guarded", () => {
  it("returns what the action returns", async () => {
    expect(await guarded(async () => ok)).toBe(ok);
  });

  it("lets a redirect pass through instead of showing NEXT_REDIRECT", async () => {
    const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/login;307;",
    });
    await expect(
      guarded(async () => {
        throw redirect;
      }),
    ).rejects.toBe(redirect);
    expect(reportError).not.toHaveBeenCalled();
  });

  it("lets notFound pass through too", async () => {
    const notFound = Object.assign(new Error("NEXT_HTTP_ERROR_FALLBACK;404"), {
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
    await expect(
      guarded(async () => {
        throw notFound;
      }),
    ).rejects.toBe(notFound);
  });

  it("shows a permission refusal as written and does not report it", async () => {
    const result = await guarded(async () => {
      throw new Error("You do not have permission to manage fixtures.");
    });
    expect(result.error).toBe("You do not have permission to manage fixtures.");
    expect(reportError).not.toHaveBeenCalled();
  });

  it("keeps a plain sentence a database function raised on purpose", async () => {
    const result = await guarded(async () => {
      throw Object.assign(new Error("ERROR: Club not found."), { code: "P0001" });
    });
    expect(result.error).toBe("Club not found.");
  });

  it("keeps a raised sentence when the error is a bare PostgREST object", async () => {
    const result = await guarded(async () => {
      throw { code: "P0001", message: "Choose both players." };
    });
    expect(result.error).toBe("Choose both players.");
  });

  it("maps an unknown database error to a plain sentence and reports it", async () => {
    const result = await guarded(async () => {
      throw Object.assign(
        new Error('insert or update on table "matches" violates foreign key constraint'),
        { code: "23503" },
      );
    });
    expect(result.error).toBe(GENERIC_ERROR);
    expect(reportError).toHaveBeenCalledOnce();
  });

  it("maps a non-Error throw to the same sentence", async () => {
    const result = await guarded(async () => {
      throw "boom";
    });
    expect(result.error).toBe(GENERIC_ERROR);
  });
});

describe("dbFail", () => {
  it("keeps a raised sentence, minus the ERROR: prefix, and does not report it", () => {
    expect(dbFail({ code: "P0001", message: "ERROR: Club not found." })).toEqual({
      error: "Club not found.",
    });
    expect(reportError).not.toHaveBeenCalled();
  });

  it("turns an RLS or privilege refusal into one permission sentence", () => {
    for (const error of [
      { code: "42501", message: 'permission denied for table matches' },
      { code: "42501", message: 'new row violates row-level security policy for table "teams"' },
      { message: 'permission denied for table players' },
      { message: 'new row violates row-level security policy for table "players"' },
    ]) {
      expect(dbFail(error).error).toBe(PERMISSION_ERROR);
    }
    expect(reportError).not.toHaveBeenCalled();
  });

  it("keeps the closed-season lock sentence (check_violation) and nothing else from 23514", () => {
    const lock = "Season is closed and read-only. The owner must reopen it before making changes.";
    expect(dbFail({ code: "23514", message: lock })).toEqual({ error: lock });
    expect(reportError).not.toHaveBeenCalled();
    expect(
      dbFail({ code: "23514", message: 'new row violates check constraint "matches_score_check"' })
        .error,
    ).toBe(GENERIC_ERROR);
  });

  it("gives a unique violation a friendly sentence", () => {
    expect(
      dbMessage({ code: "23505", message: 'duplicate key value violates unique constraint "teams_slug_key"' }),
    ).toBe(DUPLICATE_ERROR);
  });

  it("hides everything else behind the generic sentence and reports it", () => {
    const error = { code: "23503", message: 'violates foreign key constraint "x"' };
    expect(dbFail(error).error).toBe(GENERIC_ERROR);
    expect(reportError).toHaveBeenCalledWith(error, { scope: "admin-action" });
  });
});
