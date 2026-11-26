import { describe, expect, it } from "vitest";
import { managementFee, MIN_SQUAD, splitFee, squadAfter, SWAP_FEE_TK, tk, TRANSFER_DEADLINE } from "./rules";

describe("transfer window rules", () => {
  it("closes at 11:59 PM Bangladesh time on 28 November 2026", () => {
    expect(new Date(TRANSFER_DEADLINE).toISOString()).toBe("2026-11-28T17:59:00.000Z");
  });

  it("charges 15% of the fee on a direct deal and a fixed 8 TK on a swap", () => {
    expect(managementFee("direct", 40)).toBe(6);
    expect(managementFee("direct", 30)).toBe(4.5);
    expect(managementFee("direct", 0)).toBe(0);
    expect(managementFee("direct", Number.NaN)).toBe(0);
    expect(managementFee("swap", 0)).toBe(SWAP_FEE_TK);
    expect(managementFee("swap", 500)).toBe(8);
  });

  it("splits the fee however the clubs agree", () => {
    expect(splitFee(6, 50)).toEqual([3, 3]);
    expect(splitFee(6, 100)).toEqual([6, 0]);
    expect(splitFee(8, 25)).toEqual([2, 6]);
    expect(splitFee(4.5, 50)).toEqual([2.25, 2.25]);
    expect(splitFee(6, 150)).toEqual([6, 0]);
  });

  it("cancels a deal that leaves a squad below 24, and only that", () => {
    expect(MIN_SQUAD).toBe(24);
    expect(squadAfter(25, 1, 0)).toEqual({ after: 24, ok: true });
    expect(squadAfter(25, 2, 0)).toEqual({ after: 23, ok: false });
    expect(squadAfter(24, 2, 1)).toEqual({ after: 23, ok: false });
    expect(squadAfter(24, 1, 1)).toEqual({ after: 24, ok: true });
    expect(squadAfter(31, 0, 5)).toEqual({ after: 36, ok: true });
  });

  it("writes TK without trailing zeros", () => {
    expect(tk(6)).toBe("6 TK");
    expect(tk(4.5)).toBe("4.5 TK");
    expect(tk(2.25)).toBe("2.25 TK");
  });
});
