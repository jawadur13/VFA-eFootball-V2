import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { revalidateTag } = vi.hoisted(() => ({ revalidateTag: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag }));

import { POST } from "./route";

const req = (body: unknown, auth?: string) =>
  new Request("http://x/api/revalidate", {
    method: "POST",
    headers: auth ? { authorization: auth } : {},
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("revalidate", () => {
  beforeEach(() => {
    vi.stubEnv("REVALIDATE_SECRET", "s3cret");
    revalidateTag.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("fails closed when REVALIDATE_SECRET is unset", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    const res = await POST(req({ tables: ["matches"] }, "Bearer s3cret"));
    expect(res.status).toBe(503);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("rejects a missing or wrong secret", async () => {
    expect((await POST(req({ tables: ["matches"] }))).status).toBe(401);
    expect((await POST(req({ tables: ["matches"] }, "Bearer nope"))).status).toBe(401);
    expect((await POST(req({ tables: ["matches"] }, "Bearer s3cret-longer"))).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("rejects a body that is not JSON, names no tables, or names an unknown one", async () => {
    expect((await POST(req("not json", "Bearer s3cret"))).status).toBe(400);
    expect((await POST(req({}, "Bearer s3cret"))).status).toBe(400);
    expect((await POST(req({ tables: [] }, "Bearer s3cret"))).status).toBe(400);
    const res = await POST(req({ tables: ["matches", "constructor"] }, "Bearer s3cret"));
    expect(res.status).toBe(400);
    expect((await res.json()).unknown).toEqual(["constructor"]);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("expires every tag a result touches, each once, with no stale window", async () => {
    const res = await POST(req({ tables: ["matches", "player_match_stats"] }, "Bearer s3cret"));
    expect(res.status).toBe(200);
    const { tags } = await res.json();
    expect([...tags].sort()).toEqual(["matches", "standings", "stats"]);
    expect(revalidateTag).toHaveBeenCalledTimes(3);
    for (const tag of tags) expect(revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 });
  });
});
