import { describe, expect, it } from "vitest";
import { defaultRoundIndex, shortRoundLabel } from "./bracket-rounds";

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
