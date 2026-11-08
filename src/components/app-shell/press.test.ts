import { describe, expect, it } from "vitest";
import { PRESS_MAX_HEIGHT, PRESS_MAX_WIDTH, movedTooFar, pressable } from "./press";

const base = { width: 120, height: 44, disabled: false, noPress: false };

describe("pressable", () => {
  it("presses an ordinary button or row", () => {
    expect(pressable(base)).toBe(true);
    expect(pressable({ ...base, width: PRESS_MAX_WIDTH })).toBe(true);
  });

  it("never scales a card wider than the cap", () => {
    expect(pressable({ ...base, width: PRESS_MAX_WIDTH + 1 })).toBe(false);
  });

  it("never scales a card taller than the cap, however narrow", () => {
    expect(pressable({ ...base, height: PRESS_MAX_HEIGHT })).toBe(true);
    expect(pressable({ ...base, width: 170, height: PRESS_MAX_HEIGHT + 1 })).toBe(false);
  });

  it("skips disabled, opted-out, unlaid-out and missing elements", () => {
    expect(pressable({ ...base, disabled: true })).toBe(false);
    expect(pressable({ ...base, noPress: true })).toBe(false);
    expect(pressable({ ...base, width: 0 })).toBe(false);
    expect(pressable({ ...base, height: 0 })).toBe(false);
    expect(pressable(null)).toBe(false);
  });
});

describe("movedTooFar", () => {
  it("keeps the press through a small wobble", () => {
    expect(movedTooFar(3, 4)).toBe(false);
  });
  it("cancels it once the finger scrolls", () => {
    expect(movedTooFar(0, 11)).toBe(true);
    expect(movedTooFar(8, 8)).toBe(true);
  });
});
