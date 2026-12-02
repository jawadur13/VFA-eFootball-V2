import { describe, expect, it } from "vitest";
import { bracketColumns, defaultRoundIndex, shortRoundLabel } from "./bracket-rounds";

describe("shortRoundLabel", () => {
  it("shortens the usual knockout names", () => {
    expect(shortRoundLabel("Round of 16")).toBe("R16");
    expect(shortRoundLabel("Quarter-finals")).toBe("QF");
    expect(shortRoundLabel("Semi-finals")).toBe("SF");
    expect(shortRoundLabel("Final")).toBe("F");
  });
  it("keeps a name it does not know", () => {
    expect(shortRoundLabel("Play-offs")).toBe("Play-offs");
  });
  it("does not call a semi-final the final", () => {
    expect(shortRoundLabel("Semi-final")).toBe("SF");
  });
});

describe("bracketColumns", () => {
  const match = (stageId: string, roundNumber: number | null, roundLabel: string | null, id: string) => ({
    id,
    stageId,
    roundNumber,
    roundLabel,
  });
  it("splits a stage that holds several rounds, in round order", () => {
    const columns = bracketColumns(
      [{ id: "ko", name: "Knockout" }],
      [match("ko", 2, "Final", "f"), match("ko", 1, "Semi Final", "a"), match("ko", 1, "Semi Final", "b")],
    );
    expect(columns.map((c) => [c.name, c.matches.map((m) => m.id)])).toEqual([
      ["Semi Final", ["a", "b"]],
      ["Final", ["f"]],
    ]);
  });
  it("keeps a stage with one round, or none, as one column under its own name", () => {
    const columns = bracketColumns(
      [
        { id: "sf", name: "Semi-finals" },
        { id: "f", name: "Final" },
        { id: "later", name: "Later" },
      ],
      [match("sf", 1, "Round 1", "a"), match("f", null, null, "b"), match("group", 1, "Round 1", "c")],
    );
    expect(columns.map((c) => [c.name, c.matches.length])).toEqual([
      ["Semi-finals", 1],
      ["Final", 1],
      ["Later", 0],
    ]);
  });
  it("puts matches without a round after the rounds", () => {
    const columns = bracketColumns(
      [{ id: "ko", name: "Knockout" }],
      [match("ko", null, null, "x"), match("ko", 1, "Semi Final", "a")],
    );
    expect(columns.map((c) => c.name)).toEqual(["Semi Final", "Knockout"]);
  });
});

describe("defaultRoundIndex", () => {
  const stage = (...status: string[]) => ({
    matches: status.map((s) => ({ status: s })),
  });
  it("opens on the first round with something left to play", () => {
    expect(defaultRoundIndex([stage("played"), stage("played", "scheduled"), stage("scheduled")])).toBe(1);
  });
  it("opens on the last round once everything is played", () => {
    expect(defaultRoundIndex([stage("played"), stage("played")])).toBe(1);
  });
  it("copes with no stages", () => {
    expect(defaultRoundIndex([])).toBe(0);
  });
});
