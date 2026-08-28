import { describe, expect, it } from "vitest";
import {
  byNumber,
  compareAdminMatches,
  compareMatches,
  type AdminMatchSort,
  type AdminOrderable,
  type Orderable,
} from "./match-order";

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

describe("the admin list's columns", () => {
  const row = (over: Partial<AdminOrderable> = {}): AdminOrderable => ({
    competitionCode: "VPL",
    gameweekNumber: 1,
    roundNumber: 1,
    createdAt: "2026-01-01",
    homeName: "Alpha",
    awayName: "Beta",
    status: "played",
    ...over,
  });

  const sorted = (rows: AdminOrderable[], field: AdminMatchSort, asc = true) =>
    [...rows].sort(compareAdminMatches(field, asc));

  it("defaults to the order the public list uses", () => {
    const late = row({ gameweekNumber: 9 });
    const early = row({ gameweekNumber: 2 });
    expect(sorted([late, early], "gameweek")).toEqual([early, late]);
  });

  it("puts the work first when sorting by status", () => {
    // Not alphabetical: a scheduled match is something to do, a played one is
    // something done, and a bye is neither.
    const rows = [
      row({ status: "bye" }),
      row({ status: "played" }),
      row({ status: "scheduled" }),
      row({ status: "live" }),
      row({ status: "postponed" }),
    ];
    expect(sorted(rows, "status").map((r) => r.status)).toEqual([
      "live",
      "scheduled",
      "postponed",
      "played",
      "bye",
    ]);
  });

  it("keeps Gameweek order inside a status block", () => {
    // The point of the fallback. Without it the five blocks are internally
    // in whatever order the rows arrived, and the page moves between visits.
    const rows = [
      row({ status: "scheduled", gameweekNumber: 18 }),
      row({ status: "played", gameweekNumber: 4 }),
      row({ status: "scheduled", gameweekNumber: 3 }),
    ];
    expect(sorted(rows, "status").map((r) => [r.status, r.gameweekNumber])).toEqual([
      ["scheduled", 3],
      ["scheduled", 18],
      ["played", 4],
    ]);
  });

  it("sorts by club, and separates two matches between the same pair", () => {
    const rows = [
      row({ homeName: "Zulu", awayName: "Alpha" }),
      row({ homeName: "Alpha", awayName: "Zulu" }),
      row({ homeName: "Alpha", awayName: "Beta" }),
    ];
    expect(sorted(rows, "match").map((r) => `${r.homeName} v ${r.awayName}`)).toEqual([
      "Alpha v Beta",
      "Alpha v Zulu",
      "Zulu v Alpha",
    ]);
  });

  it("sorts competitions the way the site displays them, not A–Z", () => {
    // Alphabetically VCC comes first; on this site VPL does.
    const rows = [
      row({ competitionCode: "VSS" }),
      row({ competitionCode: "VCC" }),
      row({ competitionCode: "VPL" }),
      row({ competitionCode: "VCL" }),
    ];
    expect(sorted(rows, "competition").map((r) => r.competitionCode)).toEqual([
      "VPL",
      "VCL",
      "VCC",
      "VSS",
    ]);
  });

  it("reverses the whole thing, tiebreaks included", () => {
    const rows = [
      row({ status: "scheduled", gameweekNumber: 3 }),
      row({ status: "scheduled", gameweekNumber: 18 }),
      row({ status: "played", gameweekNumber: 4 }),
    ];
    expect(sorted(rows, "status", false).map((r) => [r.status, r.gameweekNumber])).toEqual(
      [
        ["played", 4],
        ["scheduled", 18],
        ["scheduled", 3],
      ],
    );
  });

  it("does not blow up on a status nobody has defined an order for", () => {
    const rows = [row({ status: "abandoned" }), row({ status: "scheduled" })];
    expect(sorted(rows, "status").map((r) => r.status)).toEqual([
      "scheduled",
      "abandoned",
    ]);
  });
});
