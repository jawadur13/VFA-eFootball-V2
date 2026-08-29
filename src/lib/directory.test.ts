import { describe, expect, it } from "vitest";
import {
  filterDirectory,
  orderDirectory,
  type DirectoryPlayer,
} from "./directory";

const player = (
  over: Partial<DirectoryPlayer> & { name: string },
): DirectoryPlayer => ({
  id: over.name,
  position: "MF",
  jerseyNo: null,
  captainRank: null,
  clubName: "Beast Era FC",
  clubSlug: "beast-era-fc",
  ...over,
});

const squad = [
  player({ name: "Keeper", position: "GK", jerseyNo: 1 }),
  player({ name: "Back", position: "DF", jerseyNo: 4 }),
  player({ name: "Winger", position: "FW", jerseyNo: 11 }),
];

describe("ordering the directory", () => {
  it("groups by club, and keeps squad order inside each one", () => {
    // The point of the club order: the directory reads as a run of squads
    // rather than as one alphabetical wall of names.
    const list = [
      player({
        name: "Zed",
        clubName: "Astral Warriors",
        clubSlug: "aw",
        position: "FW",
        jerseyNo: 9,
      }),
      player({
        name: "Amy",
        clubName: "Beast Era FC",
        position: "GK",
        jerseyNo: 1,
      }),
      player({
        name: "Bob",
        clubName: "Astral Warriors",
        clubSlug: "aw",
        position: "GK",
        jerseyNo: 1,
      }),
    ];
    expect(orderDirectory(list, "club", true).map((p) => p.name)).toEqual([
      "Bob", // Astral Warriors, keeper first
      "Zed", // Astral Warriors, forward
      "Amy", // Beast Era FC
    ]);
  });

  it("turns the clubs round without shuffling players inside them", () => {
    const list = [
      player({
        name: "Amy",
        clubName: "Astral Warriors",
        clubSlug: "aw",
        position: "GK",
        jerseyNo: 1,
      }),
      player({
        name: "Zed",
        clubName: "Astral Warriors",
        clubSlug: "aw",
        position: "FW",
        jerseyNo: 9,
      }),
      player({
        name: "Bob",
        clubName: "Beast Era FC",
        position: "GK",
        jerseyNo: 1,
      }),
    ];
    expect(orderDirectory(list, "club", false).map((p) => p.name)).toEqual([
      "Bob", // Beast Era FC now first
      "Amy", // Astral Warriors, still keeper before forward
      "Zed",
    ]);
  });

  it("puts a player with no club last, whichever way the arrow points", () => {
    // "No club" is not a club name that sorts after the last one.
    const list = [
      player({ name: "Free", clubName: null, clubSlug: null }),
      player({ name: "Signed", clubName: "Astral Warriors", clubSlug: "aw" }),
    ];
    expect(orderDirectory(list, "club", true).map((p) => p.name)).toEqual([
      "Signed",
      "Free",
    ]);
    expect(orderDirectory(list, "club", false).map((p) => p.name)).toEqual([
      "Signed",
      "Free",
    ]);
  });

  it("hands the other orders to the squad rules, unchanged", () => {
    expect(
      orderDirectory(squad, "position", true).map((p) => p.position),
    ).toEqual(["GK", "DF", "FW"]);
    expect(
      orderDirectory(squad, "number", false).map((p) => p.jerseyNo),
    ).toEqual([11, 4, 1]);
    expect(orderDirectory(squad, "name", true).map((p) => p.name)).toEqual([
      "Back",
      "Keeper",
      "Winger",
    ]);
  });
});

describe("filtering the directory", () => {
  const list = [
    player({
      name: "Amy Adams",
      clubName: "Astral Warriors",
      clubSlug: "aw",
      position: "GK",
    }),
    player({ name: "Bob Barnes", clubName: "Beast Era FC", position: "DF" }),
    player({ name: "Cat Clark", clubName: "Beast Era FC", position: "GK" }),
  ];

  it("finds a player by name", () => {
    expect(filterDirectory(list, { q: "barnes" }).map((p) => p.name)).toEqual([
      "Bob Barnes",
    ]);
  });

  it("finds a whole club by name, because that is what people type", () => {
    expect(
      filterDirectory(list, { q: "beast era" }).map((p) => p.name),
    ).toEqual(["Bob Barnes", "Cat Clark"]);
  });

  it("filters by club and by position, and by both at once", () => {
    expect(filterDirectory(list, { club: "beast-era-fc" })).toHaveLength(2);
    expect(filterDirectory(list, { position: "GK" })).toHaveLength(2);
    expect(
      filterDirectory(list, { club: "beast-era-fc", position: "GK" }).map(
        (p) => p.name,
      ),
    ).toEqual(["Cat Clark"]);
  });

  it('treats an absent filter and "all" the same way', () => {
    expect(filterDirectory(list, {})).toHaveLength(3);
    expect(
      filterDirectory(list, { club: "all", position: "all", q: "" }),
    ).toHaveLength(3);
  });

  it("returns nothing rather than everything when nothing matches", () => {
    // The failure that matters: a filter quietly ignored shows the full list
    // and reads as "these all match".
    expect(filterDirectory(list, { q: "nobody at all" })).toEqual([]);
    expect(filterDirectory(list, { club: "no-such-club" })).toEqual([]);
  });
});
