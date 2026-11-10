import { describe, expect, it } from "vitest";
import { leagueRank } from "@/lib/rank";

const rows = [
  { playerId: "a", goals: 9 },
  { playerId: "b", goals: 7 },
  { playerId: "c", goals: 7 },
  { playerId: "d", goals: 2 },
];

describe("leagueRank", () => {
  it("ranks by value, highest first", () => {
    expect(leagueRank(rows, "a", "goals")).toEqual({ rank: 1, of: 4, tied: false });
    expect(leagueRank(rows, "d", "goals")).toEqual({ rank: 4, of: 4, tied: false });
  });

  it("gives level players the same rank and flags it", () => {
    expect(leagueRank(rows, "b", "goals")).toEqual({ rank: 2, of: 4, tied: true });
    expect(leagueRank(rows, "c", "goals")).toEqual({ rank: 2, of: 4, tied: true });
  });

  it("is null for a player who is not on the board or has none", () => {
    expect(leagueRank(rows, "zzz", "goals")).toBeNull();
    expect(leagueRank([{ playerId: "e", goals: 0 }], "e", "goals")).toBeNull();
    expect(leagueRank([], "a", "goals")).toBeNull();
  });

  it("works for any metric key", () => {
    expect(leagueRank([{ playerId: "a", assists: 3 }, { playerId: "b", assists: 5 }], "a", "assists")).toEqual({
      rank: 2,
      of: 2,
      tied: false,
    });
  });
});
