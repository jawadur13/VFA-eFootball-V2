import { describe, expect, it } from "vitest";
import { NO_POOL_FILTERS, anyPoolFilter, poolFiltersId, readPoolFilters, writePoolFilters } from "./pool-filters";

const ctx = { categories: ["c1", "__other__"], statusAllowed: true };

describe("pool filters", () => {
  it("round-trips the chips", () => {
    const f = { pos: "GK", cat: "c1", status: "sold" } as const;
    expect(readPoolFilters(writePoolFilters(f), ctx)).toEqual(f);
  });
  it("writes nothing for no filter", () => {
    expect(writePoolFilters(NO_POOL_FILTERS)).toBe("");
    expect(anyPoolFilter(NO_POOL_FILTERS)).toBe(false);
  });
  it("never stores the search text", () => {
    expect(writePoolFilters({ ...NO_POOL_FILTERS, ...{ q: "haaland" } } as never)).toBe("");
    expect(readPoolFilters("q=haaland", ctx)).toEqual(NO_POOL_FILTERS);
  });
  it("drops a category that no longer exists and a bad position", () => {
    expect(readPoolFilters("cat=gone&pos=XX", ctx)).toEqual(NO_POOL_FILTERS);
  });
  it("drops the outcome chip while there is no outcome yet (setup)", () => {
    expect(readPoolFilters("status=sold&pos=FW", { ...ctx, statusAllowed: false })).toEqual({
      pos: "FW",
      cat: null,
      status: null,
    });
  });
  it("is empty for nothing saved or garbage", () => {
    expect(readPoolFilters(null, ctx)).toEqual(NO_POOL_FILTERS);
    expect(readPoolFilters("%%%", ctx)).toEqual(NO_POOL_FILTERS);
  });
  it("is keyed by auction", () => {
    expect(poolFiltersId("a1")).toBe("auction-pool:a1");
  });
});
