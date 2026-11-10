import { describe, expect, it } from "vitest";
import { groupByGameweek } from "./match-groups";

const m = (id: string, seasonNumber: number | null, gameweekLabel: string | null, seasonName: string | null = null) => ({
  id,
  seasonNumber,
  seasonName: seasonName ?? (seasonNumber === null ? null : `Season ${String(seasonNumber).padStart(2, "0")}`),
  gameweekLabel,
});

describe("groupByGameweek", () => {
  it("groups one season by Gameweek, headings without a season", () => {
    const groups = groupByGameweek([m("a", 9, "Gameweek 1"), m("b", 9, "Gameweek 1"), m("c", 9, "Gameweek 2")]);
    expect(groups.map((g) => [g.label, g.matches.map((x) => x.id)])).toEqual([
      ["Gameweek 1", ["a", "b"]],
      ["Gameweek 2", ["c"]],
    ]);
  });
  it("keeps the same Gameweek of two seasons apart, and names the season", () => {
    const groups = groupByGameweek([m("a", 9, "Gameweek 3"), m("b", 8, "Gameweek 3"), m("c", 9, "Gameweek 3")]);
    expect(groups.map((g) => [g.label, g.matches.map((x) => x.id)])).toEqual([
      ["Season 09 · Gameweek 3", ["a", "c"]],
      ["Season 08 · Gameweek 3", ["b"]],
    ]);
    expect(new Set(groups.map((g) => g.key)).size).toBe(2);
  });
  it("labels a match with no Gameweek, and falls back to the season's name", () => {
    const groups = groupByGameweek([m("a", null, null, "Pre-season"), m("b", 9, null)]);
    expect(groups.map((g) => g.label)).toEqual([
      "Pre-season · Not yet in a Gameweek",
      "Season 09 · Not yet in a Gameweek",
    ]);
  });
});
