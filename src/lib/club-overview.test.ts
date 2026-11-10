import { describe, expect, it } from "vitest";
import {
  biggestWinOf,
  lastPlayed,
  positionSeries,
  sparklinePoints,
  positionsLabel,
  topScorerOf,
  type OverviewMatch,
} from "./club-overview";

let n = 0;
function m(over: Partial<OverviewMatch>): OverviewMatch {
  n += 1;
  return {
    id: `m${n}`,
    status: "played",
    homeTeamId: "me",
    awayTeamId: "x",
    homeScore: 1,
    awayScore: 0,
    competitionCode: "VPL",
    gameweekNumber: n,
    roundNumber: null,
    createdAt: `2026-01-${String(10 + n).padStart(2, "0")}`,
    homeName: "Me",
    seasonNumber: 1,
    ...over,
  };
}

describe("lastPlayed", () => {
  it("takes the newest five played matches, oldest to latest in the result", () => {
    const rows = [
      m({ id: "a", seasonNumber: 1, gameweekNumber: 1 }),
      m({ id: "b", seasonNumber: 2, gameweekNumber: 1 }),
      m({ id: "c", seasonNumber: 2, gameweekNumber: 2 }),
      m({ id: "d", seasonNumber: 2, gameweekNumber: 3 }),
      m({ id: "e", seasonNumber: 2, gameweekNumber: 4 }),
      m({ id: "f", seasonNumber: 2, gameweekNumber: 5 }),
      m({ id: "sched", status: "scheduled", seasonNumber: 3, homeScore: null, awayScore: null }),
    ];
    expect(lastPlayed(rows, 5).map((r) => r.id)).toEqual(["b", "c", "d", "e", "f"]);
  });

  it("skips a played match with no score", () => {
    const rows = [m({ id: "a" }), m({ id: "b", homeScore: null })];
    expect(lastPlayed(rows, 5).map((r) => r.id)).toEqual(["a"]);
  });
});

describe("biggestWinOf", () => {
  it("is the widest margin the club won by, home or away", () => {
    const rows = [
      m({ id: "a", homeScore: 2, awayScore: 0 }),
      m({ id: "b", homeTeamId: "x", awayTeamId: "me", homeScore: 1, awayScore: 5 }),
      m({ id: "lost", homeScore: 0, awayScore: 9 }),
    ];
    expect(biggestWinOf(rows, "me")?.id).toBe("b");
  });

  it("breaks a margin tie by more goals, then the newer match", () => {
    const rows = [
      m({ id: "a", homeScore: 2, awayScore: 0 }),
      m({ id: "b", homeScore: 3, awayScore: 1 }),
      m({ id: "c", homeScore: 3, awayScore: 1 }),
    ];
    expect(biggestWinOf(rows, "me")?.id).toBe("c");
  });

  it("is null when the club never won", () => {
    expect(biggestWinOf([m({ homeScore: 1, awayScore: 1 })], "me")).toBeNull();
    expect(biggestWinOf([], "me")).toBeNull();
  });
});

describe("positionSeries", () => {
  const season = (number: number, code: string, rank: number | null) => ({
    seasonNumber: number,
    seasonName: `Season ${number}`,
    competitionCode: code,
    rank,
  });

  it("keeps one league finish per season, oldest first, ignoring cups and unranked ones", () => {
    const out = positionSeries([
      season(3, "VPL", 2),
      season(3, "VCL", 1),
      season(2, "VPL", null),
      season(1, "VPL", 5),
    ]);
    expect(out).toEqual([
      { seasonNumber: 1, seasonName: "Season 1", rank: 5 },
      { seasonNumber: 3, seasonName: "Season 3", rank: 2 },
    ]);
  });
});

describe("sparklinePoints", () => {
  it("puts first place at the top and the lowest finish at the bottom", () => {
    const pts = sparklinePoints(
      [
        { seasonNumber: 1, seasonName: "S1", rank: 1 },
        { seasonNumber: 2, seasonName: "S2", rank: 5 },
        { seasonNumber: 3, seasonName: "S3", rank: 3 },
      ],
      100,
      40,
      4,
    );
    expect(pts[0]).toMatchObject({ x: 4, y: 4 });
    expect(pts[1]).toMatchObject({ x: 50, y: 36 });
    expect(pts[2].x).toBe(96);
    expect(pts[2].y).toBe(20);
  });

  it("copes with every finish being the same", () => {
    const pts = sparklinePoints(
      [
        { seasonNumber: 1, seasonName: "S1", rank: 2 },
        { seasonNumber: 2, seasonName: "S2", rank: 2 },
      ],
      100,
      40,
      4,
    );
    expect(pts.map((p) => p.y)).toEqual([20, 20]);
  });
});

describe("positionsLabel", () => {
  it("lists every finish for a screen reader", () => {
    expect(
      positionsLabel([
        { seasonNumber: 1, seasonName: "Season 01", rank: 5 },
        { seasonNumber: 2, seasonName: "Season 02", rank: 1 },
      ]),
    ).toBe("League finishing position by season: Season 01, 5th; Season 02, 1st");
  });
});

describe("topScorerOf", () => {
  const row = (id: string, goals: number, assists = 0) => ({
    player_id: id,
    goals,
    assists,
    players: { name: id.toUpperCase(), photo_url: null },
  });

  it("sums a player's rows and picks the most goals", () => {
    const top = topScorerOf([row("a", 2), row("b", 3), row("a", 2)]);
    expect(top).toEqual({ playerId: "a", name: "A", photoUrl: null, goals: 4 });
  });

  it("breaks a tie on assists, then name", () => {
    expect(topScorerOf([row("a", 2, 0), row("b", 2, 1)])?.playerId).toBe("b");
    expect(topScorerOf([row("b", 2), row("a", 2)])?.playerId).toBe("a");
  });

  it("is null when nobody scored", () => {
    expect(topScorerOf([row("a", 0, 3)])).toBeNull();
    expect(topScorerOf([])).toBeNull();
  });
});
