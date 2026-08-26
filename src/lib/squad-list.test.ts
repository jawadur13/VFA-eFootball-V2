import { describe, expect, it } from "vitest";
import { parseSquadList } from "./squad-list";

/**
 * Every shape a real auction list arrives in.
 *
 * The parser exists so nobody has to reformat sixteen lists before they can
 * use the import screen, which means these are not edge cases — they are the
 * cases.
 */
describe("parseSquadList", () => {
  it("reads a bare list of names", () => {
    const rows = parseSquadList("Erling Haaland\nRodri\nBernardo Silva");
    expect(rows.map((row) => row.name)).toEqual([
      "Erling Haaland",
      "Rodri",
      "Bernardo Silva",
    ]);
    expect(rows.every((row) => row.position === null && row.jersey === null)).toBe(true);
  });

  it("reads name, position and number in any order", () => {
    expect(parseSquadList("Erling Haaland, FW, 9")[0]).toMatchObject({
      name: "Erling Haaland",
      position: "FW",
      jersey: 9,
    });
    expect(parseSquadList("9, Erling Haaland, FW")[0]).toMatchObject({
      name: "Erling Haaland",
      position: "FW",
      jersey: 9,
    });
    expect(parseSquadList("FW | 9 | Erling Haaland")[0]).toMatchObject({
      name: "Erling Haaland",
      position: "FW",
      jersey: 9,
    });
  });

  it("reads a tab-separated paste from a spreadsheet", () => {
    const rows = parseSquadList("Erling Haaland\tFW\t9\nRodri\tMF\t16");
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ name: "Rodri", position: "MF", jersey: 16 });
  });

  it("understands the words people actually write for a position", () => {
    expect(parseSquadList("Alisson, Goalkeeper")[0].position).toBe("GK");
    expect(parseSquadList("Rodri, CDM")[0].position).toBe("MF");
    expect(parseSquadList("Vinicius, LW")[0].position).toBe("FW");
    expect(parseSquadList("Dias, cb")[0].position).toBe("DF");
  });

  it("strips list numbering but never a shirt number", () => {
    expect(parseSquadList("1. Erling Haaland")[0]).toMatchObject({
      name: "Erling Haaland",
      jersey: null,
    });
    expect(parseSquadList("12) Rodri")[0]).toMatchObject({
      name: "Rodri",
      jersey: null,
    });
    // No punctuation after it, so this is a shirt number and must survive.
    expect(parseSquadList("9 Erling Haaland")[0]).toMatchObject({
      name: "Erling Haaland",
      jersey: 9,
    });
  });

  it("ignores blank lines, quotes and a spreadsheet header row", () => {
    const rows = parseSquadList(
      ["Name,Position,No", '"Erling Haaland",FW,9', "", "   ", "Rodri"].join("\n"),
    );
    expect(rows.map((row) => row.name)).toEqual(["Erling Haaland", "Rodri"]);
  });

  it("keeps a name that is only one word", () => {
    expect(parseSquadList("Rodri")[0].name).toBe("Rodri");
    expect(parseSquadList("Rodri, 16")[0]).toMatchObject({ name: "Rodri", jersey: 16 });
  });

  it("drops the same name twice — a slip in the list, not two players", () => {
    const rows = parseSquadList("Erling Haaland\nerling  haaland\nRodri");
    expect(rows.map((row) => row.name)).toEqual(["Erling Haaland", "Rodri"]);
  });

  it("refuses to invent a player from an empty list", () => {
    expect(parseSquadList("")).toEqual([]);
    expect(parseSquadList("\n\n   \n")).toEqual([]);
  });

  it("keeps the original line, so a preview can show what it read", () => {
    expect(parseSquadList("  9, Erling Haaland, FW  ")[0].source).toBe(
      "9, Erling Haaland, FW",
    );
  });

  it("does not mistake a long name for a position", () => {
    // "Fernando" starts with F, but only a whole field of two or three
    // letters is a position.
    expect(parseSquadList("Fernando Torres")[0]).toMatchObject({
      name: "Fernando Torres",
      position: null,
    });
  });
});
