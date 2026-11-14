import { describe, expect, it } from "vitest";
import { demandByCategory } from "./shortlist-demand";

const cats = [{ id: "m", name: "Marquee" }, { id: "a", name: "A" }, { id: "b", name: "B" }];

describe("demandByCategory", () => {
  it("adds up starred players and stars per category, in the admin's order", () => {
    const rows = demandByCategory([
      { categoryId: "a", shortlisted: 3, status: "queued" },
      { categoryId: "a", shortlisted: 0, status: "queued" },
      { categoryId: "m", shortlisted: 5, status: "queued" },
      { categoryId: "m", shortlisted: 2, status: "kept" },
      { categoryId: null, shortlisted: 1, status: "queued" },
    ], cats);
    expect(rows).toEqual([
      { id: "m", name: "Marquee", players: 2, starredPlayers: 2, stars: 7 },
      { id: "a", name: "A", players: 2, starredPlayers: 1, stars: 3 },
      { id: null, name: "No category", players: 1, starredPlayers: 1, stars: 1 },
    ]);
  });
  it("leaves out withdrawn players and empty groups", () => {
    expect(demandByCategory([{ categoryId: "b", shortlisted: 4, status: "withdrawn" }], cats)).toEqual([]);
  });
  it("puts a player whose category is gone under No category", () => {
    expect(demandByCategory([{ categoryId: "zz", shortlisted: 1, status: "queued" }], cats))
      .toEqual([{ id: null, name: "No category", players: 1, starredPlayers: 1, stars: 1 }]);
  });
});
