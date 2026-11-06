import { describe, it, expect } from "vitest";
import {
  initialState,
  maxBid,
  purchase,
  replay,
  validateBid,
  reserved,
  acquired,
  openSlots,
  totalSpent,
  remainingTotal,
  preview,
  minimumReached,
  startingBudget,
  keptCost,
} from "./auction";
import { SCENARIOS, keptNames } from "../data/scenarios";

describe("initial state", () => {
  it("starts with 76 additional, 24 reserved, 24 slots to fill, max bid 77", () => {
    const s = initialState();
    expect(s.additional).toBe(76);
    expect(reserved(s)).toBe(24);
    expect(openSlots(s)).toBe(24);
    expect(remainingTotal(s)).toBe(100);
    expect(maxBid(s)).toBe(77);
  });
});

describe("Scenario A — 77 CR first purchase", () => {
  const s = purchase(initialState(), "A", 77);
  it("matches the spec", () => {
    expect(s.additional).toBe(0);
    expect(reserved(s)).toBe(23);
    expect(acquired(s)).toBe(1);
    expect(openSlots(s)).toBe(23);
    expect(maxBid(s)).toBe(1);
  });
  it("cannot bid 2 next, can bid 1", () => {
    expect(validateBid(s, 2)).toEqual({ code: "aboveMax", max: 1 });
    expect(validateBid(s, 1)).toBeNull();
  });
});

describe("Scenario B — 27 CR first purchase", () => {
  const s = purchase(initialState(), "B", 27);
  it("matches the spec", () => {
    expect(s.additional).toBe(50);
    expect(reserved(s)).toBe(23);
    expect(acquired(s)).toBe(1);
    expect(openSlots(s)).toBe(23);
    expect(maxBid(s)).toBe(51);
    expect(s.history[0].fromAdditional).toBe(26);
    expect(s.history[0].fromReserve).toBe(1);
  });
});

describe("Scenario C — 20 + 15 + 10", () => {
  const s = replay([
    { player: "1", price: 20 },
    { player: "2", price: 15 },
    { player: "3", price: 10 },
  ]);
  it("follows the formula (76 − 19 − 14 − 9 = 34)", () => {
    expect(totalSpent(s)).toBe(45);
    expect(s.additional).toBe(34);
    expect(reserved(s)).toBe(21);
    expect(acquired(s)).toBe(3);
    expect(openSlots(s)).toBe(21);
    expect(maxBid(s)).toBe(35);
  });
});

describe("validation", () => {
  const s = initialState();
  it("rejects bids below 1, above B+1, non-integers, empty names", () => {
    expect(validateBid(s, 0)).toEqual({ code: "belowMin" });
    expect(validateBid(s, 78)).toEqual({ code: "aboveMax", max: 77 });
    expect(validateBid(s, 2.5)).toEqual({ code: "notWhole" });
    expect(validateBid(s, 5, "  ")).toEqual({ code: "noPlayer" });
  });
  it("a 1 CR purchase below 24 never touches the additional budget", () => {
    expect(purchase(s, "x", 1).additional).toBe(76);
  });
  it("preview matches purchase", () => {
    expect(preview(s, 27)).toEqual({ additional: 50, slots: 23, maxBid: 51, fromReserve: 1 });
    expect(preview(s, 78)).toBeNull();
  });
});

describe("24 is a minimum, not a maximum", () => {
  it("big spender can still reach 24, then has nothing left", () => {
    let st = purchase(initialState(), "big", 77);
    for (let i = 0; i < 23; i++) st = purchase(st, `p${i}`, 1);
    expect(acquired(st)).toBe(24);
    expect(minimumReached(st)).toBe(true);
    expect(remainingTotal(st)).toBe(0);
    expect(maxBid(st)).toBe(0);
    expect(validateBid(st, 1)).toEqual({ code: "noBudget" });
  });

  it("after 24 the reserve is released: max bid = all money left", () => {
    let st = initialState();
    for (let i = 0; i < 24; i++) st = purchase(st, `p${i}`, 1);
    expect(acquired(st)).toBe(24);
    expect(reserved(st)).toBe(0);
    expect(st.additional).toBe(76);
    expect(maxBid(st)).toBe(76);
    expect(validateBid(st, 77)).toEqual({ code: "aboveMax", max: 76 });
  });

  it("a 25th player is paid fully from the additional budget", () => {
    let st = initialState();
    for (let i = 0; i < 24; i++) st = purchase(st, `p${i}`, 1);
    st = purchase(st, "p25", 10);
    expect(acquired(st)).toBe(25);
    expect(st.history[24].fromReserve).toBe(0);
    expect(st.history[24].fromAdditional).toBe(10);
    expect(st.additional).toBe(66);
    expect(maxBid(st)).toBe(66);
    expect(totalSpent(st)).toBe(34);
  });

  it("can keep signing until the money runs out", () => {
    let st = initialState();
    for (let i = 0; i < 100; i++) st = purchase(st, `p${i}`, 1);
    expect(acquired(st)).toBe(100);
    expect(remainingTotal(st)).toBe(0);
    expect(validateBid(st, 1)).toEqual({ code: "noBudget" });
  });
});

describe("scenario data stays consistent with the engine", () => {
  for (const sc of SCENARIOS) {
    it(`Scenario ${sc.id}`, () => {
      const s = replay(sc.buys, initialState(sc.keep ? keptNames(sc.keep.mode, sc.keep.count) : []));
      expect(s.budget).toBe(sc.expect.budget);
      expect(s.additional).toBe(sc.expect.additional);
      expect(reserved(s)).toBe(sc.expect.reserved);
      expect(acquired(s)).toBe(sc.expect.acquired);
      expect(maxBid(s)).toBe(sc.expect.maxBid);
      expect(totalSpent(s)).toBe(sc.expect.spent);
    });
  }
});

describe("retention / direct signing", () => {
  it("costs 6 CR for the 1st and 12 CR for the 2nd (18 total)", () => {
    expect(startingBudget(0)).toBe(100);
    expect(startingBudget(1)).toBe(94);
    expect(startingBudget(2)).toBe(82);
    expect(() => initialState(["a", "b", "c"])).toThrow();
  });

  it("1 kept: 94 CR, 23 protected, 71 to bid, max first bid 72", () => {
    const s = initialState(["Lamine Yamal"]);
    expect(acquired(s)).toBe(1);
    expect(reserved(s)).toBe(23);
    expect(s.additional).toBe(71);
    expect(maxBid(s)).toBe(72);
    expect(remainingTotal(s)).toBe(94);
    expect(keptCost(s)).toBe(6);
    expect(totalSpent(s)).toBe(0);
  });

  it("2 kept: 82 CR, 22 protected, 60 to bid, max first bid 61", () => {
    const s = initialState(["a", "b"]);
    expect(acquired(s)).toBe(2);
    expect(reserved(s)).toBe(22);
    expect(s.additional).toBe(60);
    expect(maxBid(s)).toBe(61);
    expect(keptCost(s)).toBe(18);
  });

  it("kept players count toward 24: 2 kept + 22 at 1 CR reaches the minimum with 60 left", () => {
    let s = initialState(["a", "b"]);
    for (let i = 0; i < 22; i++) s = purchase(s, `p${i}`, 1);
    expect(acquired(s)).toBe(24);
    expect(reserved(s)).toBe(0);
    expect(maxBid(s)).toBe(60);
  });
});
