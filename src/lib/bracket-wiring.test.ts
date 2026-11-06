import { describe, expect, it } from "vitest";
import { validateWiring, type WiringMatch } from "./bracket-wiring";

function m(id: string, over: Partial<WiringMatch> = {}): WiringMatch {
  return {
    id,
    competitionId: "c1",
    nextMatchId: null,
    nextSlot: null,
    isTwoLegged: false,
    tieId: null,
    leg: null,
    ...over,
  };
}

describe("validateWiring", () => {
  it("accepts a valid wiring", () => {
    const list = [m("qf1"), m("qf2", { nextMatchId: "sf", nextSlot: "away" }), m("sf")];
    expect(validateWiring(list, "qf1", "sf", "home")).toBeNull();
  });

  it("accepts re-saving the same wiring", () => {
    const list = [m("qf1", { nextMatchId: "sf", nextSlot: "home" }), m("sf")];
    expect(validateWiring(list, "qf1", "sf", "home")).toBeNull();
  });

  it("accepts clearing the wiring", () => {
    const list = [m("qf1", { nextMatchId: "sf", nextSlot: "home" }), m("sf")];
    expect(validateWiring(list, "qf1", null, null)).toBeNull();
  });

  it("refuses a target without a slot", () => {
    expect(validateWiring([m("a"), m("b")], "a", "b", null)).toMatch(/home or away/);
  });

  it("refuses a self-reference", () => {
    expect(validateWiring([m("a")], "a", "a", "home")).toMatch(/itself/);
  });

  it("refuses a target in another competition", () => {
    const list = [m("a"), m("b", { competitionId: "c2" })];
    expect(validateWiring(list, "a", "b", "home")).toMatch(/another competition/);
  });

  it("refuses a target that is a leg", () => {
    const list = [m("a"), m("t", { isTwoLegged: true }), m("l1", { tieId: "t", leg: 1 })];
    expect(validateWiring(list, "a", "l1", "home")).toMatch(/leg/);
    // The tie itself is a fine target.
    expect(validateWiring(list, "a", "t", "home")).toBeNull();
  });

  it("refuses a source that is a leg", () => {
    const list = [m("t", { isTwoLegged: true }), m("l2", { tieId: "t", leg: 2 }), m("f")];
    expect(validateWiring(list, "l2", "f", "home")).toMatch(/leg/);
  });

  it("refuses a slot already fed by another match", () => {
    const list = [m("qf1"), m("qf2", { nextMatchId: "sf", nextSlot: "home" }), m("sf")];
    expect(validateWiring(list, "qf1", "sf", "home")).toMatch(/already/);
  });

  it("refuses a cycle", () => {
    // sf -> f already; wiring f -> sf would loop.
    const list = [m("sf", { nextMatchId: "f", nextSlot: "home" }), m("f")];
    expect(validateWiring(list, "f", "sf", "away")).toMatch(/loop/);
  });

  it("refuses a longer cycle", () => {
    const list = [
      m("a", { nextMatchId: "b", nextSlot: "home" }),
      m("b", { nextMatchId: "c", nextSlot: "home" }),
      m("c"),
    ];
    expect(validateWiring(list, "c", "a", "home")).toMatch(/loop/);
  });

  it("refuses unknown matches", () => {
    expect(validateWiring([m("a")], "a", "zzz", "home")).toMatch(/not found/);
    expect(validateWiring([m("a")], "zzz", "a", "home")).toMatch(/not found/);
  });
});
