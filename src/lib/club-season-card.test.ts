import { describe, it, expect } from "vitest";
import { latestSeasonCard, type CardSeason } from "@/lib/club-season-card";

const rec = (won: number, drawn: number, lost: number, gf: number, ga: number) => ({
  played: won + drawn + lost,
  won,
  drawn,
  lost,
  goalsFor: gf,
  goalsAgainst: ga,
  goalDiff: gf - ga,
  winRate: 0,
});

const s = (seasonNumber: number, code: string, rank: number | null, record = rec(1, 0, 0, 2, 1)): CardSeason => ({
  seasonNumber,
  seasonName: `Season ${seasonNumber}`,
  seasonSlug: `s${seasonNumber}`,
  competitionCode: code,
  rank,
  record,
});

describe("latestSeasonCard", () => {
  it("is null for a club with no history", () => {
    expect(latestSeasonCard([])).toBeNull();
  });

  it("uses only the newest season, whatever order the rows arrive in", () => {
    const card = latestSeasonCard([s(7, "VFA", 3), s(8, "VFA", 2), s(6, "VFA", 1)]);
    expect(card?.seasonNumber).toBe(8);
    expect(card?.rank).toBe(2);
  });

  it("sums every competition in that season", () => {
    const card = latestSeasonCard([
      s(8, "VFA", 4, rec(5, 2, 1, 15, 7)),
      s(8, "CUP", null, rec(2, 0, 1, 6, 4)),
    ]);
    expect(card).toMatchObject({ played: 11, won: 7, drawn: 2, lost: 2, goalsFor: 21, goalsAgainst: 11, goalDiff: 10 });
  });

  it("takes the position from the competition that has one", () => {
    const card = latestSeasonCard([s(8, "CUP", null), s(8, "VFA", 5)]);
    expect(card?.rank).toBe(5);
  });

  it("has no position when no competition was ranked", () => {
    expect(latestSeasonCard([s(8, "CUP", null)])?.rank).toBeNull();
  });
});
