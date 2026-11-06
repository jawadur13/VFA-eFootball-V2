import { describe, expect, it } from "vitest";
import { roundRobin, BYE, type ScheduledRound } from "./fixtures";

/**
 * The scheduler is generated once and then lived with for a whole season, so
 * the properties that matter are structural: everyone plays everyone, nobody
 * plays twice in a round, and nobody sits out twice while another team never
 * does.
 */

const teams = (n: number) => Array.from({ length: n }, (_, i) => `t${i + 1}`);

function allPairings(rounds: ScheduledRound[]) {
  return rounds.flatMap((round) => round.pairings);
}

/** Unordered pair key, so home/away does not hide a duplicate meeting. */
const meeting = (p: { home: string; away: string }) =>
  [p.home, p.away].sort().join("|");

describe("roundRobin", () => {
  it("schedules nothing for fewer than two teams", () => {
    expect(roundRobin([], false)).toEqual([]);
    expect(roundRobin(["only"], false)).toEqual([]);
  });

  it("plays n-1 rounds for an even count", () => {
    expect(roundRobin(teams(8), false)).toHaveLength(7);
    expect(roundRobin(teams(4), false)).toHaveLength(3);
  });

  it("plays n rounds for an odd count, since one team rests each time", () => {
    expect(roundRobin(teams(7), false)).toHaveLength(7);
    expect(roundRobin(teams(5), false)).toHaveLength(5);
  });

  it("has every team meet every other exactly once", () => {
    const rounds = roundRobin(teams(6), false);
    const meetings = allPairings(rounds).map(meeting);
    expect(new Set(meetings).size).toBe(meetings.length);
    // 6 teams → 15 distinct pairs.
    expect(meetings).toHaveLength(15);
  });

  it("never gives a team two matches in the same round", () => {
    for (const round of roundRobin(teams(10), false)) {
      const playing = round.pairings.flatMap((p) => [p.home, p.away]);
      expect(new Set(playing).size).toBe(playing.length);
    }
  });

  it("rests each team exactly once when the count is odd", () => {
    const rounds = roundRobin(teams(7), false);
    const rested = rounds.map((round) => round.byeTeam);
    expect(rested.filter(Boolean)).toHaveLength(7);
    expect(new Set(rested).size).toBe(7);
  });

  it("never leaks the bye marker into a fixture or a bye", () => {
    const rounds = roundRobin(teams(5), true);
    for (const round of rounds) {
      expect(round.byeTeam).not.toBe(BYE);
      for (const pairing of round.pairings) {
        expect(pairing.home).not.toBe(BYE);
        expect(pairing.away).not.toBe(BYE);
      }
    }
  });

  it("doubles the season and reverses the venue", () => {
    const single = roundRobin(teams(4), false);
    const double = roundRobin(teams(4), true);

    expect(double).toHaveLength(single.length * 2);
    const first = single[0].pairings[0];
    const mirrored = double[single.length].pairings[0];
    expect(mirrored).toEqual({ home: first.away, away: first.home });
  });

  it("has every pair meet twice — once each way — over a double season", () => {
    const pairings = allPairings(roundRobin(teams(6), true));
    const counts = new Map<string, number>();
    for (const pairing of pairings) {
      counts.set(meeting(pairing), (counts.get(meeting(pairing)) ?? 0) + 1);
    }
    expect([...counts.values()].every((count) => count === 2)).toBe(true);

    // And the second meeting is at the other ground.
    const ordered = new Map<string, string[]>();
    for (const pairing of pairings) {
      const key = meeting(pairing);
      ordered.set(key, [...(ordered.get(key) ?? []), pairing.home]);
    }
    for (const homes of ordered.values()) {
      expect(new Set(homes).size).toBe(2);
    }
  });

  it("splits home and away evenly across a double season", () => {
    const pairings = allPairings(roundRobin(teams(8), true));
    const home = new Map<string, number>();
    const away = new Map<string, number>();
    for (const pairing of pairings) {
      home.set(pairing.home, (home.get(pairing.home) ?? 0) + 1);
      away.set(pairing.away, (away.get(pairing.away) ?? 0) + 1);
    }
    for (const team of teams(8)) {
      expect(home.get(team)).toBe(away.get(team));
    }
  });
  /** H/A/- per round for one team. */
  const venueString = (rounds: ScheduledRound[], id: string) =>
    rounds
      .map((r) =>
        r.pairings.some((p) => p.home === id) ? "H" : r.pairings.some((p) => p.away === id) ? "A" : "-",
      )
      .join("");

  it("no team plays more than two consecutive away games in a single round-robin (n=4,6,8,10)", () => {
    for (const n of [4, 6, 8, 10]) {
      const ids = teams(n);
      const rounds = roundRobin(ids, false);
      for (const id of ids) {
        const venues = venueString(rounds, id);
        expect(venues).not.toMatch(/AAA|HHH/);
        const homes = [...venues].filter((v) => v === "H").length;
        expect(Math.abs(homes - (n - 1 - homes))).toBeLessThanOrEqual(1);
      }
    }
  });

  it("alternates venues for odd counts too, with the rest round as a gap", () => {
    for (const n of [3, 5, 7, 9]) {
      const ids = teams(n);
      const rounds = roundRobin(ids, false);
      for (const id of ids) {
        const venues = venueString(rounds, id);
        expect(venues.replace(/-/g, "")).not.toMatch(/AAA|HHH/);
        const homes = [...venues].filter((v) => v === "H").length;
        const aways = [...venues].filter((v) => v === "A").length;
        expect(Math.abs(homes - aways)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("over a double season no team has four in a row, and only the half boundary can have three", () => {
    // The second half replays the first with venues swapped, in the same order
    // (the spec for a double round), so a team whose first half ends in a
    // repeated venue can run three across the boundary. That is the strongest
    // guarantee the circle method gives here.
    for (const n of [4, 5, 6, 7, 8, 9, 10]) {
      const ids = teams(n);
      const rounds = roundRobin(ids, true);
      const half = rounds.length / 2;
      for (const id of ids) {
        const venues = venueString(rounds, id).replace(/-/g, "");
        expect(venues).not.toMatch(/AAAA|HHHH/);
        const playedFirst = venueString(rounds.slice(0, half), id).replace(/-/g, "").length;
        for (const m of venues.matchAll(/(?=(AAA|HHH))/g)) {
          // A triple must start in the last two games of the first half.
          expect(m.index).toBeGreaterThanOrEqual(playedFirst - 2);
          expect(m.index).toBeLessThan(playedFirst);
        }
      }
    }
  });
});
