import { describe, expect, it } from "vitest";
import {
  addTally, between, friendlyLeaders, friendlyOpponents, friendlyScorers, friendlyTally, mergeOpponents,
  homeFriendlies, managerFriendlyTally, playerFriendlyTotals, splitFriendlies, type Friendly, type FriendlyStatRow,
} from "./friendlies";

const club = (id: string) => ({ teamId: id, name: `Club ${id.toUpperCase()}`, shortName: null, slug: id, logoUrl: null });
let n = 0;
const fr = (home: string, away: string, score: [number, number] | null, extra: Partial<Friendly> = {}): Friendly => ({
  id: `f${++n}`,
  seasonId: "s9",
  seasonName: "Season 09",
  seasonNumber: 9,
  kickoffAt: null,
  status: score ? "played" : "scheduled",
  home: club(home),
  away: club(away),
  homeScore: score?.[0] ?? null,
  awayScore: score?.[1] ?? null,
  motm: null,
  note: null,
  createdAt: "2026-11-29T10:00:00Z",
  ...extra,
});

describe("friendlies", () => {
  const list = [
    fr("a", "b", [2, 1], { kickoffAt: "2026-11-20T15:00:00Z" }),
    fr("b", "a", [0, 0], { kickoffAt: "2026-11-25T15:00:00Z" }),
    fr("a", "c", [1, 3], { kickoffAt: "2026-11-22T15:00:00Z", seasonId: "s8" }),
    fr("c", "b", null, { kickoffAt: "2026-12-05T15:00:00Z" }),
    fr("a", "b", null),
  ];

  it("splits upcoming (soonest first, undated last) from results (latest first)", () => {
    const { upcoming, results } = splitFriendlies(list);
    expect(upcoming.map((f) => f.home.teamId + f.away.teamId)).toEqual(["cb", "ab"]);
    expect(results.map((f) => f.kickoffAt)).toEqual(["2026-11-25T15:00:00Z", "2026-11-22T15:00:00Z", "2026-11-20T15:00:00Z"]);
  });

  it("tallies a club's friendlies and its record against each opponent", () => {
    expect(friendlyTally(list, "a")).toEqual({ played: 3, won: 1, drawn: 1, lost: 1, goalsFor: 3, goalsAgainst: 4 });
    expect(between(list, "a", "b")).toHaveLength(3);
    const opp = friendlyOpponents(list, "a");
    expect(opp.find((o) => o.teamId === "b")).toMatchObject({ played: 2, won: 1, drawn: 1, lost: 0 });
  });

  it("adds official and friendly numbers together", () => {
    const off = { played: 4, won: 2, drawn: 1, lost: 1, goalsFor: 6, goalsAgainst: 4 };
    expect(addTally(off, friendlyTally(list, "a"))).toEqual({ played: 7, won: 3, drawn: 2, lost: 2, goalsFor: 9, goalsAgainst: 8 });
    const merged = mergeOpponents(
      [{ teamId: "b", name: "Club B", slug: "b", logo: null, ...off }],
      friendlyOpponents(list, "a"),
    );
    expect(merged[0]).toMatchObject({ teamId: "b", played: 6, won: 3 });
    expect(merged.map((m) => m.teamId)).toEqual(["b", "c"]);
  });

  const stats: FriendlyStatRow[] = [
    { friendlyId: list[0].id, teamId: "a", playerId: "p1", playerName: "Ann", photoUrl: null, goals: 2, assists: 0 },
    { friendlyId: list[0].id, teamId: "b", playerId: "p2", playerName: "Bob", photoUrl: null, goals: 1, assists: 0 },
    { friendlyId: list[0].id, teamId: "a", playerId: "p3", playerName: "Cy", photoUrl: null, goals: 0, assists: 2 },
    { friendlyId: list[2].id, teamId: "a", playerId: "p1", playerName: "Ann", photoUrl: null, goals: 1, assists: 1 },
  ];

  it("ranks friendly scorers and totals one player, by season too", () => {
    expect(friendlyLeaders(stats).map((l) => [l.playerId, l.goals, l.assists])).toEqual([["p1", 3, 1], ["p2", 1, 0], ["p3", 0, 2]]);
    const withMotm = [{ ...list[0], motm: { id: "p1", name: "Ann", photoUrl: null, teamId: "a" } }, ...list.slice(1)];
    expect(playerFriendlyTotals({ friendlies: withMotm, stats }, "p1")).toEqual({ goals: 3, assists: 1, motm: 1 });
    expect(playerFriendlyTotals({ friendlies: withMotm, stats }, "p1", "s9")).toEqual({ goals: 2, assists: 0, motm: 1 });
  });

  it("lists one friendly's scorers by side", () => {
    const s = friendlyScorers(stats, list[0]);
    expect(s.home.map((r) => r.playerId)).toEqual(["p1", "p3"]);
    expect(s.away.map((r) => r.playerId)).toEqual(["p2"]);
  });

  it("counts a manager's friendlies only in the seasons they held the club, and after it for the club they run now", () => {
    const s8 = fr("a", "b", [1, 0], { seasonNumber: 8 });
    const s9 = fr("a", "c", [0, 2], { seasonNumber: 9 });
    expect(managerFriendlyTally([s8, s9], [{ teamId: "a", seasons: [8], current: false }])).toMatchObject({ played: 1, won: 1 });
    expect(managerFriendlyTally([s8, s9], [{ teamId: "a", seasons: [8], current: true }])).toMatchObject({ played: 2, won: 1, lost: 1 });
    expect(managerFriendlyTally([s8, s9], [{ teamId: "a", seasons: [], current: true }])).toMatchObject({ played: 2 });
    expect(managerFriendlyTally([s8, s9], [{ teamId: "b", seasons: [9], current: false }])).toMatchObject({ played: 0 });
  });

  it("puts at most six on the home page, three of each, the other side filling in", () => {
    const up = (k: number) => Array.from({ length: k }, (_, i) => fr("a", "b", null, { kickoffAt: `2026-12-0${i + 1}T10:00:00Z` }));
    const done = (k: number) => Array.from({ length: k }, (_, i) => fr("a", "b", [1, 0], { kickoffAt: `2026-11-1${i}T10:00:00Z` }));
    const count = (r: ReturnType<typeof homeFriendlies>) => [r.upcoming.length, r.results.length, r.total];
    expect(count(homeFriendlies([...up(7), ...done(0)]))).toEqual([6, 0, 7]);
    expect(count(homeFriendlies([...up(7), ...done(5)]))).toEqual([3, 3, 12]);
    expect(count(homeFriendlies([...up(1), ...done(8)]))).toEqual([1, 5, 9]);
    expect(count(homeFriendlies([]))).toEqual([0, 0, 0]);
  });
});
