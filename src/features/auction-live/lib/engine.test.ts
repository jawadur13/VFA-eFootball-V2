import { describe, expect, it } from "vitest";
import { bidOptions, bidRefusal, clubState, extendedEndsAt, formatCR, outfieldAllowed } from "./engine";

const none = { kept: 0, keptGk: 0, purchases: [] as { price: number; gk: boolean }[] };

describe("clubState — same vectors as test/db/auction.db.test.ts", () => {
  it("77.0 / 72.0 / 61.0 max bid with 0 / 1 / 2 kept", () => {
    expect(clubState(none).maxBid).toBe(770);
    expect(clubState({ ...none, kept: 1 }).maxBid).toBe(720);
    const two = clubState({ ...none, kept: 2 });
    expect(two.maxBid).toBe(610);
    expect(two.start).toBe(820);
  });
  it("20 + 15 + 10 → 34.0 additional, 35.0 max (Scenario C)", () => {
    const s = clubState({ ...none, purchases: [200, 150, 100].map((price) => ({ price, gk: false })) });
    expect(s.additional).toBe(340);
    expect(s.maxBid).toBe(350);
    expect(s.openSlots).toBe(21);
  });
  it("from 24 players max bid = all money left", () => {
    const purchases = Array.from({ length: 24 }, (_, i) => ({ price: 10, gk: i < 2 }));
    const s = clubState({ ...none, purchases });
    expect(s.openSlots).toBe(0);
    expect(s.maxBid).toBe(760);
  });
});

describe("goalkeeper rule (§2.2)", () => {
  const outfield = (n: number, gk = 0) =>
    clubState({ ...none, purchases: [...Array(n).fill({ price: 10, gk: false }), ...Array(gk).fill({ price: 10, gk: true })] });
  it("22 outfield, 0 GK: outfield blocked", () => expect(outfieldAllowed(outfield(22))).toBe(false));
  it("21 outfield, 1 GK: allowed (2 slots > 1 needed)", () => expect(outfieldAllowed(outfield(21, 1))).toBe(true));
  it("22 outfield, 1 GK: blocked (1 slot, 1 needed)", () => expect(outfieldAllowed(outfield(22, 1))).toBe(false));
  it("2 GK already: never blocked", () => expect(outfieldAllowed(outfield(22, 2))).toBe(true));
});

describe("bidRefusal (§2.3)", () => {
  const s = clubState(none);
  const ctx = { position: "MF" as const, amount: 10, top: null, step: 2, leading: false, live: true };
  it("accepts an opening 1.0", () => expect(bidRefusal(s, ctx)).toBeNull());
  it("refuses while not live", () => expect(bidRefusal(s, { ...ctx, live: false })?.code).toBe("paused"));
  it("refuses the leader", () => expect(bidRefusal(s, { ...ctx, top: 10, amount: 12, leading: true })?.code).toBe("leading"));
  it("refuses below top + step", () => expect(bidRefusal(s, { ...ctx, top: 10, amount: 11 })).toEqual({ code: "tooLow", min: 12 }));
  it("refuses above max", () => expect(bidRefusal(s, { ...ctx, amount: 771 })).toEqual({ code: "aboveMax", max: 770 }));
});

describe("bidOptions (D8)", () => {
  it("opening: main 1.0, quick buttons from 0", () => expect(bidOptions(null, 2)).toEqual({ main: 10, plus1: 10, plus2: 20, plus5: 50 }));
  it("after 12.4 with step 0.2", () => expect(bidOptions(124, 2)).toEqual({ main: 126, plus1: 134, plus2: 144, plus5: 174 }));
});

describe("timer (0055)", () => {
  it("goes back to T when more than T/2 is left, and clears the run", () =>
    expect(extendedEndsAt(15_000, 0, 20, 3)).toEqual({ endsAt: 20_000, lateBids: 0 }));
  it("goes back to T/2 at or under T/2, and adds to the run", () => {
    expect(extendedEndsAt(7_000, 0, 20, 0)).toEqual({ endsAt: 10_000, lateBids: 1 });
    expect(extendedEndsAt(10_000, 0, 20, 2)).toEqual({ endsAt: 10_000, lateBids: 3 });
  });
  it("goes back to T on the 5th late bid in a row", () =>
    expect(extendedEndsAt(3_000, 0, 20, 4)).toEqual({ endsAt: 20_000, lateBids: 0 }));
  it("follows the player's own timer", () =>
    expect(extendedEndsAt(20_000, 0, 30, 0)).toEqual({ endsAt: 30_000, lateBids: 0 }));
});

it("formats tenths with one decimal", () => {
  expect(formatCR(586)).toBe("58.6");
  expect(formatCR(10)).toBe("1.0");
});
