import { beforeEach, describe, expect, it, vi } from "vitest";

const updateTag = vi.fn();
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ updateTag, revalidatePath }));

const { invalidate } = await import("@/server/admin/invalidate");

beforeEach(() => {
  updateTag.mockClear();
  revalidatePath.mockClear();
});

describe("invalidate", () => {
  it("expires the tags of every table once, and revalidates each path", () => {
    invalidate(["teams", "players"], ["/admin/teams", "/teams"]);
    // teams -> teams, matches, standings; players -> players, teams, stats
    expect([...updateTag.mock.calls.map((c) => c[0])].sort()).toEqual(
      ["matches", "players", "standings", "stats", "teams"].sort(),
    );
    expect(revalidatePath.mock.calls).toEqual([["/admin/teams"], ["/teams"]]);
  });

  it("takes no paths", () => {
    invalidate(["news"]);
    expect(updateTag).toHaveBeenCalledWith("news");
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("revalidates a layout when asked", () => {
    invalidate(["seasons"], [["/", "layout"], "/admin/seasons"]);
    expect(revalidatePath.mock.calls).toEqual([["/", "layout"], ["/admin/seasons"]]);
  });

  it("does not accept a table that does not exist", () => {
    // Never called: the point is that this line does not typecheck.
    const typo = () =>
      // @ts-expect-error a typo must fail typecheck, not silently expire nothing
      invalidate(["tems"]);
    expect(typo).toBeTypeOf("function");
  });
});
