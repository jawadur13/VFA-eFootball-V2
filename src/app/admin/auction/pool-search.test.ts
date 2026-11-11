import { describe, expect, it } from "vitest";
import { hiddenPicked, hiddenPickedNote, searchPool, visiblePicked } from "./pool-search";

const lots = [
  { id: "1", name: "Sergio Agüero" },
  { id: "2", name: "Erling Haaland" },
  { id: "3", name: "Kylian Mbappé" },
  { id: "4", name: "Jamal Musiala" },
];

describe("searchPool", () => {
  it("returns everyone for an empty or blank search", () => {
    expect(searchPool(lots, "")).toEqual(lots);
    expect(searchPool(lots, "   ")).toEqual(lots);
  });

  it("ignores accents and case", () => {
    expect(searchPool(lots, "aguero").map((l) => l.id)).toEqual(["1"]);
    expect(searchPool(lots, "MBAPPE").map((l) => l.id)).toEqual(["3"]);
  });

  it("does not guess at misspellings", () => {
    expect(searchPool(lots, "haland")).toEqual([]);
  });

  it("matches every word, in any order", () => {
    expect(searchPool(lots, "haaland erling").map((l) => l.id)).toEqual(["2"]);
  });

  it("keeps the list's order", () => {
    expect(searchPool(lots, "a").map((l) => l.id)).toEqual(["1", "2", "3", "4"]);
  });
});

describe("visiblePicked", () => {
  it("is only the ticked rows the search still shows", () => {
    const picked = new Set(["1", "2", "4"]);
    const shown = searchPool(lots, "erling");
    expect(visiblePicked(picked, shown)).toEqual(["2"]);
  });

  it("is every ticked row when nothing is searched", () => {
    expect(visiblePicked(new Set(["4", "1"]), lots)).toEqual(["1", "4"]);
  });

  it("is empty when nothing visible is ticked", () => {
    expect(visiblePicked(new Set(["1"]), [lots[1]])).toEqual([]);
  });
});

describe("hiddenPicked", () => {
  // Filters keep 1, 2, 3 (4 is filtered out); the search then shows only 2.
  const filtered = lots.slice(0, 3);
  const shown = [lots[1]];

  it("splits hidden ticks by what hid them", () => {
    expect(hiddenPicked(new Set(["1", "2", "4"]), lots, filtered, shown)).toEqual({ search: 1, filters: 1 });
  });

  it("counts nothing when every tick is on screen", () => {
    expect(hiddenPicked(new Set(["2"]), lots, filtered, shown)).toEqual({ search: 0, filters: 0 });
  });

  it("ignores ticks for players no longer in the pool", () => {
    expect(hiddenPicked(new Set(["gone"]), lots, filtered, shown)).toEqual({ search: 0, filters: 0 });
  });
});

describe("hiddenPickedNote", () => {
  it("is nothing when nothing is hidden", () => {
    expect(hiddenPickedNote({ search: 0, filters: 0 })).toBeNull();
  });

  it("names the search", () => {
    expect(hiddenPickedNote({ search: 2, filters: 0 })).toBe(
      "2 more ticked but hidden by the search. Only the ticked players shown are moved.",
    );
  });

  it("names the filters", () => {
    expect(hiddenPickedNote({ search: 0, filters: 1 })).toBe(
      "1 more ticked but hidden by the filters. Only the ticked players shown are moved.",
    );
  });

  it("gives each cause its count when both hide ticks", () => {
    expect(hiddenPickedNote({ search: 1, filters: 2 })).toBe(
      "3 more ticked but hidden (1 by the search, 2 by the filters). Only the ticked players shown are moved.",
    );
  });
});
