import { describe, expect, it } from "vitest";
import { byNumber, compareMatches, type Orderable } from "./match-order";

/**
 * The ordering that carries an imported season.
 *
 * VFA's older seasons are a raw list of results — no Gameweeks, and for the
 * cups nobody knows which round a match was. Every field the sort normally
 * uses ties, so the last rule decides the whole page.
 */
function match(over: Partial<Orderable> & { id: string }): Orderable & { id: string } {
  return {
    competitionCode: "VPL",
    gameweekNumber: null,
    roundNumber: null,
    createdAt: "2026-01-01T00:00:00Z",
    homeName: null,
    ...over,
  };
}

const order = (list: (Orderable & { id: string })[]) =>
  [...list].sort(compareMatches).map((m) => m.id);

describe("compareMatches", () => {
  it("puts an earlier Gameweek first", () => {
    const list = [
      match({ id: "gw2", gameweekNumber: 2 }),
      match({ id: "gw1", gameweekNumber: 1 }),
    ];
    expect(order(list)).toEqual(["gw1", "gw2"]);
  });

  it("keeps a match with no Gameweek after one that has it", () => {
    const list = [match({ id: "none" }), match({ id: "gw1", gameweekNumber: 1 })];
    expect(order(list)).toEqual(["gw1", "none"]);
  });

  it("orders by round within a competition", () => {
    const list = [
      match({ id: "r2", roundNumber: 2 }),
      match({ id: "r1", roundNumber: 1 }),
    ];
    expect(order(list)).toEqual(["r1", "r2"]);
  });

  it("falls back to the order they were written in", () => {
    // The imported-season case: no Gameweek, no round, one competition. The
    // list should come back the way it went in.
    const list = [
      match({ id: "third", createdAt: "2026-01-01T00:00:03Z", homeName: "Arsenal" }),
      match({ id: "first", createdAt: "2026-01-01T00:00:01Z", homeName: "Chelsea" }),
      match({ id: "second", createdAt: "2026-01-01T00:00:02Z", homeName: "Bayern" }),
    ];
    expect(order(list)).toEqual(["first", "second", "third"]);
  });

  it("does not sort an imported season alphabetically", () => {
    // What it used to do, and why an archive read as "all of Arsenal's
    // matches, then all of Bayern's" instead of as a season.
    const list = [
      match({ id: "zulu", createdAt: "2026-01-01T00:00:01Z", homeName: "Zulu FC" }),
      match({ id: "alpha", createdAt: "2026-01-01T00:00:02Z", homeName: "Alpha FC" }),
    ];
    expect(order(list)).toEqual(["zulu", "alpha"]);
  });

  it("still separates by name when even the write time is identical", () => {
    const list = [
      match({ id: "b", homeName: "Bayern" }),
      match({ id: "a", homeName: "Arsenal" }),
    ];
    expect(order(list)).toEqual(["a", "b"]);
  });

  it("orders the competitions before falling back to either", () => {
    const list = [
      match({ id: "vcl", competitionCode: "VCL", createdAt: "2026-01-01T00:00:01Z" }),
      match({ id: "vpl", competitionCode: "VPL", createdAt: "2026-01-01T00:00:09Z" }),
    ];
    expect(order(list)).toEqual(["vpl", "vcl"]);
  });
});

/**
 * `byNumber` is exported because the admin match list needs the same rule, and
 * had the broken form of it. These are the two cases the subtraction gets
 * wrong.
 */
describe("byNumber", () => {
  it("returns 0 when both are missing, rather than NaN", () => {
    expect(byNumber(null, null)).toBe(0);
  });

  it("puts a missing value last, whichever side it is on", () => {
    expect(byNumber(null, 3)).toBeGreaterThan(0);
    expect(byNumber(3, null)).toBeLessThan(0);
  });

  it("orders two numbers low to high", () => {
    expect(byNumber(1, 2)).toBeLessThan(0);
    expect(byNumber(5, 5)).toBe(0);
  });
});
