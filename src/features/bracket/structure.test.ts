import { describe, expect, it } from "vitest";
import { findBracket } from "./record";
import {
  BYES,
  feederLabel,
  newClubs,
  nextOf,
  ordinal,
  pathOf,
  ROUNDS,
  seedsOf,
  skippedFinishes,
  TIES,
  tieById,
  type BracketRecord,
} from "./structure";

const record = findBracket(9, "vfa-crown-cup") as BracketRecord;

describe("the Season 09 Crown Cup seeding", () => {
  it("is found by its season and slug only", () => {
    expect(record).not.toBeNull();
    expect(findBracket(8, "vfa-crown-cup")).toBeNull();
    expect(findBracket(9, "vfa-champions-league")).toBeNull();
  });

  it("seeds 11 different clubs 1 to 11, in order", () => {
    expect(record.clubs.map((c) => c.seed)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(new Set(record.clubs.map((c) => c.id)).size).toBe(11);
  });

  it("follows the Season 08 table, with clubs that were not in it last", () => {
    const places = record.clubs.map((c) => c.finish ?? Infinity);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(new Set(record.clubs.map((c) => c.finish)).size).toBe(11);
    expect(newClubs(record).map((c) => c.name)).toEqual(["RAVENIX"]);
    expect(skippedFinishes(record)).toEqual([4, 11]);
  });
});

describe("the bracket (rulebook 4.6.4)", () => {
  const pairs = (round: string) =>
    TIES.filter((t) => t.round === round).map((t) => [t.home, t.away].map((e) => seedsOf(e).join("/")).join(" v "));

  it("is the rulebook's, round by round", () => {
    expect(pairs("R1")).toEqual(["6 v 11", "7 v 10", "8 v 9"]);
    expect(pairs("QF")).toEqual(["1 v 8/9", "2 v 7/10", "3 v 6/11", "4 v 5"]);
    expect(pairs("SF")).toEqual(["1/8/9 v 4/5", "2/7/10 v 3/6/11"]);
    expect(pairs("F")).toEqual(["1/4/5/8/9 v 2/3/6/7/10/11"]);
    expect(ROUNDS.map((r) => r.key)).toEqual(["R1", "QF", "SF", "F"]);
  });

  it("starts every seed once: five in the Quarter-finals, six in Round 1", () => {
    const starts = TIES.flatMap((t) =>
      [t.home, t.away].flatMap((e) => ("seed" in e ? [{ seed: e.seed, round: t.round }] : [])),
    ).sort((a, b) => a.seed - b.seed);
    expect(starts.map((s) => s.seed)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(starts.every((s) => s.round === (s.seed <= BYES ? "QF" : "R1"))).toBe(true);
  });

  it("sends every winner to one place, and ends at the Final", () => {
    const next = TIES.map((t) => nextOf(t.id));
    expect(next.filter((n) => n === null)).toHaveLength(1);
    expect(nextOf("Final")).toBeNull();
    expect(nextOf("R1-3")).toEqual({ tie: "QF1", side: "away" });
    expect(nextOf("QF4")).toEqual({ tie: "SF1", side: "away" });
    const places = next.filter((n) => n !== null).map((n) => `${n.tie}/${n.side}`);
    expect(new Set(places).size).toBe(places.length);
  });

  it("has the higher seed at home wherever the home club is known", () => {
    for (const tie of TIES) {
      if (!("seed" in tie.home)) continue;
      const { seed } = tie.home;
      expect(seedsOf(tie.away).every((other) => other > seed)).toBe(true);
    }
  });

  it("names a feeding tie by its seeds in Round 1 and by its number after", () => {
    expect(feederLabel("R1-3")).toBe("8 v 9");
    expect(feederLabel("QF4")).toBe("QF4");
  });
});

describe("pathOf", () => {
  it("gives a seed with a bye three matches", () => {
    expect(pathOf(1)).toEqual([
      { tie: "QF1", round: "QF", opponents: [8, 9], venue: "H" },
      { tie: "SF1", round: "SF", opponents: [4, 5], venue: "H" },
      { tie: "Final", round: "F", opponents: [2, 3, 6, 7, 10, 11], venue: "H" },
    ]);
    expect(pathOf(5).map((s) => s.venue)).toEqual(["A", "either", "either"]);
  });

  it("gives a Round 1 seed four, away only where every opponent is seeded higher", () => {
    expect(pathOf(11).map((s) => [s.round, s.opponents, s.venue])).toEqual([
      ["R1", [6], "A"],
      ["QF", [3], "A"],
      ["SF", [2, 7, 10], "A"],
      ["F", [1, 4, 5, 8, 9], "A"],
    ]);
  });

  it("agrees both ways: if one club can meet another there, the other can meet it", () => {
    for (const club of record.clubs)
      for (const step of pathOf(club.seed))
        for (const other of step.opponents) {
          const back = pathOf(other).find((s) => s.tie === step.tie);
          expect(back?.opponents).toContain(club.seed);
        }
  });

  it("keeps seeds 1 and 2 apart until the Final", () => {
    expect(pathOf(1).filter((s) => s.opponents.includes(2)).map((s) => s.tie)).toEqual(["Final"]);
  });
});

describe("helpers", () => {
  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 10, 11, 12, 13, 21, 22].map(ordinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "10th", "11th", "12th", "13th", "21st", "22nd",
    ]);
  });
  it("refuses a tie that is not in the bracket", () => {
    expect(() => tieById("QF9" as never)).toThrow();
  });
});
