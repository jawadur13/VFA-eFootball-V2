import { describe, expect, it } from "vitest";
import { hiddenPicked, searchPool, visiblePicked } from "./pool-search";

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
  it("counts the ticked rows the search hides", () => {
    expect(hiddenPicked(new Set(["1", "2", "4"]), [lots[1]])).toBe(2);
    expect(hiddenPicked(new Set(["2"]), [lots[1]])).toBe(0);
  });
});
