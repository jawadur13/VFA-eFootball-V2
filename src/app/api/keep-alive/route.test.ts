import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const { reportError, select } = vi.hoisted(() => ({ reportError: vi.fn(), select: vi.fn() }));
vi.mock("@/server/observability", () => ({ reportError }));
vi.mock("@/server/chat/log", () => ({ redactOldIps: vi.fn(async () => 0) }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: () => ({ select }) }),
}));

import { GET } from "./route";

const req = (auth?: string) =>
  new Request("http://x/api/keep-alive", {
    headers: auth ? { authorization: auth } : {},
  });

describe("keep-alive", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://p.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "k");
    reportError.mockReset();
    select.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("fails closed when CRON_SECRET is unset", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const res = await GET(req());
    expect(res.status).toBe(503);
    expect(select).not.toHaveBeenCalled();
  });

  it("rejects a wrong secret", async () => {
    vi.stubEnv("CRON_SECRET", "s");
    expect((await GET(req("Bearer nope"))).status).toBe(401);
  });

  it("returns a generic message and reports the detail on failure", async () => {
    vi.stubEnv("CRON_SECRET", "s");
    select.mockResolvedValue({ error: { message: "relation secret_table fails" } });
    const res = await GET(req("Bearer s"));
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).toContain("Keep-alive failed");
    expect(text).not.toContain("secret_table");
    expect(reportError).toHaveBeenCalled();
  });
});
