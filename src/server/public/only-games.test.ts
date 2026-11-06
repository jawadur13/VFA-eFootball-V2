import { describe, expect, it, vi } from "vitest";
import { onlyGames } from "@/server/public/only-games";

describe("onlyGames", () => {
  it("keeps matches that are not a two-legged tie, and returns the query to chain on", () => {
    const chained = {};
    const eq = vi.fn(() => chained);
    expect(onlyGames({ eq })).toBe(chained);
    expect(eq).toHaveBeenCalledWith("is_two_legged", false);
  });
});
