import { describe, expect, it } from "vitest";
import { matchesPosition, orderSquad, type OrderablePlayer } from "./squad-order";

const player = (
  name: string,
  position: string,
  jerseyNo: number | null = null,
  captainRank: number | null = null,
): OrderablePlayer => ({ name, position, jerseyNo, captainRank });

const names = (squad: OrderablePlayer[]) => squad.map((p) => p.name);

const SQUAD = [
  player("Bellingham", "MF", 5, 2),
  player("Alisson", "GK", 1),
  player("Haaland", "FW", 9, 1),
  player("Dias", "DF", 3),
  player("Trialist", "FW", null),
  player("Rodri", "MF", 16),
];

describe("orderSquad", () => {
  it("reads like a team sheet by default", () => {
    expect(names(orderSquad(SQUAD, "position", true))).toEqual([
      "Alisson",
      "Dias",
      "Bellingham",
      "Rodri",
      "Haaland",
      "Trialist",
    ]);
  });

  it("turns the positions over without shuffling the numbers inside them", () => {
    expect(names(orderSquad(SQUAD, "position", false))).toEqual([
      "Haaland",
      "Trialist",
      "Bellingham",
      "Rodri",
      "Dias",
      "Alisson",
    ]);
  });

  it("orders by shirt number", () => {
    expect(names(orderSquad(SQUAD, "number", true))).toEqual([
      "Alisson",
      "Dias",
      "Bellingham",
      "Haaland",
      "Rodri",
      "Trialist",
    ]);
  });

  it("keeps a player with no number at the bottom either way", () => {
    expect(names(orderSquad(SQUAD, "number", true)).at(-1)).toBe("Trialist");
    expect(names(orderSquad(SQUAD, "number", false)).at(-1)).toBe("Trialist");
  });

  it("orders by name", () => {
    expect(names(orderSquad(SQUAD, "name", true))).toEqual([
      "Alisson",
      "Bellingham",
      "Dias",
      "Haaland",
      "Rodri",
      "Trialist",
    ]);
  });

  it("puts the captain first, then the vice captain, then everyone else", () => {
    const order = names(orderSquad(SQUAD, "armband", true));
    expect(order.slice(0, 2)).toEqual(["Haaland", "Bellingham"]);
    expect(order.slice(2)).toEqual(["Alisson", "Dias", "Rodri", "Trialist"]);
  });

  it("turns the armbands over and still leaves everyone else last", () => {
    // Fifth captain down to captain, then the rest of the squad — not the rest
    // of the squad promoted above the captain for having no armband at all.
    const order = names(orderSquad(SQUAD, "armband", false));
    expect(order.slice(0, 2)).toEqual(["Bellingham", "Haaland"]);
    expect(order.slice(2)).toEqual(["Alisson", "Dias", "Rodri", "Trialist"]);
  });

  it("does not mutate what it was given", () => {
    const before = names(SQUAD);
    orderSquad(SQUAD, "name", true);
    expect(names(SQUAD)).toEqual(before);
  });

  it("sorts an unknown position to the bottom rather than throwing", () => {
    const odd = [player("Nobody", "XX", 40), player("Alisson", "GK", 1)];
    expect(names(orderSquad(odd, "position", true))).toEqual(["Alisson", "Nobody"]);
  });
});

describe("matchesPosition", () => {
  it("lets everyone through when nothing is chosen", () => {
    expect(matchesPosition(player("A", "GK"), "")).toBe(true);
    expect(matchesPosition(player("A", "GK"), "all")).toBe(true);
  });

  it("keeps only the chosen position", () => {
    expect(matchesPosition(player("A", "GK"), "GK")).toBe(true);
    expect(matchesPosition(player("A", "GK"), "FW")).toBe(false);
  });
});
