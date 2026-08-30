import { describe, it, expect } from "vitest";
import {
  shouldAsk,
  afterRefusal,
  snoozeMs,
  MAX_SNOOZE_MS,
  DWELL_MS,
  type InstallState,
} from "./install-prompt";

const NOW = Date.UTC(2026, 7, 30);
const MINUTE = 60_000;

/** Somebody on a phone who has settled on a page and never been asked. */
const ready: InstallState = {
  installed: false,
  standalone: false,
  phone: true,
  settled: true,
  snoozedAt: 0,
  refusals: 0,
  now: NOW,
};

describe("snoozeMs", () => {
  it("is thirty minutes for the first no, an hour for the second, three for the third", () => {
    expect(snoozeMs(1)).toBe(30 * MINUTE);
    expect(snoozeMs(2)).toBe(60 * MINUTE);
    expect(snoozeMs(3)).toBe(180 * MINUTE);
  });

  it("never grows past three hours, however many times they say no", () => {
    expect(snoozeMs(4)).toBe(MAX_SNOOZE_MS);
    expect(snoozeMs(50)).toBe(MAX_SNOOZE_MS);
    expect(MAX_SNOOZE_MS).toBe(180 * MINUTE);
  });

  it("is thirty minutes even with no refusals recorded", () => {
    // A snooze timestamp with a zero count should still mean something.
    expect(snoozeMs(0)).toBe(30 * MINUTE);
  });
});

describe("shouldAsk", () => {
  it("asks once they have settled on a page", () => {
    expect(shouldAsk(ready)).toBe(true);
  });

  it("says nothing in the first few seconds", () => {
    expect(shouldAsk({ ...ready, settled: false })).toBe(false);
  });

  it("waits five seconds", () => {
    // The number itself, so changing it is a deliberate act rather than a typo.
    expect(DWELL_MS).toBe(5000);
  });

  it("asks again when it was left alone rather than refused", () => {
    // Only the ✕ records a refusal. Nothing else starts a snooze, so a fresh
    // page with no refusal on record asks again.
    expect(shouldAsk({ ...ready, refusals: 0, snoozedAt: 0 })).toBe(true);
  });

  it("never asks somebody who already installed it", () => {
    expect(shouldAsk({ ...ready, installed: true })).toBe(false);
  });

  it("never asks inside the installed app", () => {
    expect(shouldAsk({ ...ready, standalone: true })).toBe(false);
  });

  it("leaves desktops alone", () => {
    expect(shouldAsk({ ...ready, phone: false })).toBe(false);
  });

  it("waits half an hour after one no, then asks", () => {
    const state = { ...ready, refusals: 1 };
    expect(shouldAsk({ ...state, snoozedAt: NOW - 29 * MINUTE })).toBe(false);
    expect(shouldAsk({ ...state, snoozedAt: NOW - 31 * MINUTE })).toBe(true);
  });

  it("waits an hour after two", () => {
    const state = { ...ready, refusals: 2 };
    expect(shouldAsk({ ...state, snoozedAt: NOW - 50 * MINUTE })).toBe(false);
    expect(shouldAsk({ ...state, snoozedAt: NOW - 70 * MINUTE })).toBe(true);
  });

  it("waits three hours after three, and no longer", () => {
    const state = { ...ready, refusals: 3 };
    expect(shouldAsk({ ...state, snoozedAt: NOW - 170 * MINUTE })).toBe(false);
    expect(shouldAsk({ ...state, snoozedAt: NOW - 190 * MINUTE })).toBe(true);
  });

  it("still comes back after many refusals — it caps, it does not give up", () => {
    expect(shouldAsk({ ...ready, refusals: 20, snoozedAt: NOW - 200 * MINUTE })).toBe(true);
  });

  it("treats a missing snooze as never asked rather than as long ago", () => {
    // `snoozedAt: 0` is "no record", not 1970 — which would make the window
    // look expired and ask the moment somebody arrives.
    expect(shouldAsk({ ...ready, snoozedAt: 0 })).toBe(true);
  });
});

describe("afterRefusal", () => {
  it("counts one more and starts the clock", () => {
    expect(afterRefusal(0, NOW)).toEqual({ refusals: 1, snoozedAt: NOW });
    expect(afterRefusal(2, NOW)).toEqual({ refusals: 3, snoozedAt: NOW });
  });

  it("produces a state that shouldAsk then refuses for exactly that long", () => {
    const after = afterRefusal(0, NOW);
    expect(shouldAsk({ ...ready, ...after, now: NOW + 20 * MINUTE })).toBe(false);
    expect(shouldAsk({ ...ready, ...after, now: NOW + 40 * MINUTE })).toBe(true);
  });
});
