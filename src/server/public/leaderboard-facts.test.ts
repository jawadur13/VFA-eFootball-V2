import { describe, it, expect } from "vitest";
import { attachMatchFacts, goalsPerMatch } from "./leaderboard-facts";
import type { LeaderboardRow } from "./stats";

const lb = (playerId: string, teamId: string | null, goals: number): LeaderboardRow => ({
  playerId,
  playerName: playerId,
  teamName: "T",
  teamSlug: "t",
  teamLogo: null,
  teamId,
  motm: 0,
  clubMatches: null,
  goals,
  assists: 0,
  involvement: goals,
});

describe("attachMatchFacts", () => {
  const matches = [
    { home_team_id: "A", away_team_id: "B", motm_player_id: "p1" },
    { home_team_id: "B", away_team_id: "A", motm_player_id: "p1" },
    { home_team_id: "A", away_team_id: "C", motm_player_id: "p2" },
    { home_team_id: "C", away_team_id: "B", motm_player_id: null },
  ];

  it("counts each club's games and each player's man-of-the-match awards", () => {
    const out = attachMatchFacts([lb("p1", "A", 4), lb("p2", "A", 1), lb("p3", "C", 0)], matches);
    expect(out.map((r) => [r.playerId, r.clubMatches, r.motm])).toEqual([
      ["p1", 3, 2],
      ["p2", 3, 1],
      ["p3", 2, 0],
    ]);
  });

  it("leaves clubMatches null when the club is unknown or never played", () => {
    const out = attachMatchFacts([lb("x", null, 1), lb("y", "Z", 1)], matches);
    expect(out.map((r) => r.clubMatches)).toEqual([null, null]);
  });

  it("does not mutate its input", () => {
    const rows = [lb("p1", "A", 1)];
    attachMatchFacts(rows, matches);
    expect(rows[0].motm).toBe(0);
  });

  it("handles an empty season", () => {
    expect(attachMatchFacts([lb("p1", "A", 1)], [])[0]).toMatchObject({ motm: 0, clubMatches: null });
  });
});

describe("goalsPerMatch", () => {
  it("is goals over club games, to two places", () => {
    expect(goalsPerMatch({ ...lb("p", "A", 10), clubMatches: 8 })).toBe(1.25);
    expect(goalsPerMatch({ ...lb("p", "A", 2), clubMatches: 3 })).toBe(0.67);
  });
  it("is null with no games", () => {
    expect(goalsPerMatch({ ...lb("p", "A", 2), clubMatches: null })).toBeNull();
    expect(goalsPerMatch({ ...lb("p", "A", 2), clubMatches: 0 })).toBeNull();
  });
});
