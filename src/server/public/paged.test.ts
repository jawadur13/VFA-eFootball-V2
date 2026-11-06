import { describe, it, expect } from "vitest";
import { fetchAll } from "./paged";

function pager(total: number) {
  const calls: Array<[number, number]> = [];
  const fn = async (from: number, to: number) => {
    calls.push([from, to]);
    const data = Array.from({ length: Math.max(0, Math.min(to + 1, total) - from) }, (_, i) => from + i);
    return { data, error: null };
  };
  return { fn, calls };
}

describe("fetchAll", () => {
  it("pages past the 1000-row cap", async () => {
    const { fn, calls } = pager(2003);
    const rows = await fetchAll(fn);
    expect(rows).toHaveLength(2003);
    expect(rows[2002]).toBe(2002);
    expect(calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });
  it("makes one extra call when the total is an exact multiple", async () => {
    const { fn, calls } = pager(1000);
    expect(await fetchAll(fn)).toHaveLength(1000);
    expect(calls).toHaveLength(2);
  });
  it("returns empty for no rows", async () => {
    expect(await fetchAll(async () => ({ data: null, error: null }))).toEqual([]);
  });
  it("throws when a page errors", async () => {
    await expect(
      fetchAll(async () => ({ data: null, error: { message: "boom" } })),
    ).rejects.toThrow("boom");
  });
});
