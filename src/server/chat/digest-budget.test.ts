import { describe, it, expect } from "vitest";
import { estimateTokens, fitResultsToBudget, type SeasonRows } from "./digest-budget";

const season = (n: number, rows: number): SeasonRows => ({
  season: n,
  rows: Array.from({ length: rows }, (_, i) => `S${n} | LG | GW${i} | Home | 1-0 | Away | -`),
});

describe("estimateTokens", () => {
  it("is characters over four, rounded up", () => {
    expect(estimateTokens("a".repeat(401))).toBe(101);
  });
});

describe("fitResultsToBudget", () => {
  const seasons = [season(1, 200), season(2, 200), season(3, 200)];

  it("keeps everything when it fits", () => {
    const out = fitResultsToBudget(seasons, 0, 1_000_000);
    expect(out.dropped).toEqual([]);
    expect(out.lines.length).toBe(600);
  });

  it("drops the oldest seasons' match detail first", () => {
    const all = seasons.flatMap((s) => s.rows).join("\n").length;
    // Room for roughly the newest season only.
    const out = fitResultsToBudget(seasons, 0, Math.ceil((all / 3 + 400) / 4));
    expect(out.dropped).toEqual([1, 2]);
    expect(out.lines.some((l) => l.startsWith("S3 |"))).toBe(true);
    expect(out.lines.some((l) => l.startsWith("S1 |"))).toBe(false);
    expect(out.notice).toMatch(/Seasons 1, 2/);
  });

  it("counts what is already in the digest against the budget", () => {
    const out = fitResultsToBudget(seasons, 1_000_000, 1000);
    expect(out.dropped).toEqual([1, 2, 3]);
  });

  it("never drops the newest season's rows silently below zero budget", () => {
    const out = fitResultsToBudget([season(5, 3)], 0, 1_000_000);
    expect(out.notice).toBeNull();
  });
});
