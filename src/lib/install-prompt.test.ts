import { describe, it, expect } from "vitest";
import {
  shouldAsk,
  afterRefusal,
  snoozeDays,
  MAX_SNOOZE_DAYS,
  VIEWS_BEFORE_ASKING,
  type InstallState,
} from "./install-prompt";

const NOW = Date.UTC(2026, 7, 30);
const DAY = 86_400_000;

/** Somebody on a phone, third page, who has never been asked. */
const ready: InstallState = {
  installed: false,
  standalone: false,
  phone: true,
  views: VIEWS_BEFORE_ASKING,
  snoozedAt: 0,
  refusals: 0,
  now: NOW,
};

describe("snoozeDays", () => {
  it("is one day for the first no, then two, then three", () => {
    expect(snoozeDays(1)).toBe(1);
    expect(snoozeDays(2)).toBe(2);
    expect(snoozeDays(3)).toBe(3);
  });

  it("never grows past three, however many times they say no", () => {
    expect(snoozeDays(4)).toBe(MAX_SNOOZE_DAYS);
    expect(snoozeDays(50)).toBe(MAX_SNOOZE_DAYS);
  });

  it("is a day even with no refusals recorded", () => {
    // A snooze timestamp with a zero count should still mean something.
    expect(snoozeDays(0)).toBe(1);
  });
});

describe("shouldAsk", () => {
  it("asks a phone visitor on their third page", () => {
    expect(shouldAsk(ready)).toBe(true);
  });

  it("says nothing on the first two", () => {
    expect(shouldAsk({ ...ready, views: 1 })).toBe(false);
    expect(shouldAsk({ ...ready, views: 2 })).toBe(false);
  });

  it("asks again on the next page when it was ignored rather than refused", () => {
    // Moving on without answering is not an answer. No refusal, no snooze.
    expect(shouldAsk({ ...ready, views: 4 })).toBe(true);
    expect(shouldAsk({ ...ready, views: 12 })).toBe(true);
  });

  it("never asks somebody who already installed it", () => {
    expect(shouldAsk({ ...ready, installed: true })).toBe(false);
    expect(shouldAsk({ ...ready, installed: true, views: 100 })).toBe(false);
  });

  it("never asks inside the installed app", () => {
    expect(shouldAsk({ ...ready, standalone: true })).toBe(false);
  });

  it("leaves desktops alone", () => {
    expect(shouldAsk({ ...ready, phone: false })).toBe(false);
  });

  it("waits a day after one no, and asks once the day is up", () => {
    const state = { ...ready, refusals: 1 };
    expect(shouldAsk({ ...state, snoozedAt: NOW - 20 * 3_600_000 })).toBe(false);
    expect(shouldAsk({ ...state, snoozedAt: NOW - 25 * 3_600_000 })).toBe(true);
  });

  it("waits three days after three, and no longer", () => {
    const state = { ...ready, refusals: 3 };
    expect(shouldAsk({ ...state, snoozedAt: NOW - 2.5 * DAY })).toBe(false);
    expect(shouldAsk({ ...state, snoozedAt: NOW - 3.5 * DAY })).toBe(true);
  });

  it("still comes back after many refusals — it caps, it does not give up", () => {
    expect(shouldAsk({ ...ready, refusals: 20, snoozedAt: NOW - 4 * DAY })).toBe(true);
  });

  it("treats a missing snooze as never asked rather than as long ago", () => {
    // `snoozedAt: 0` is "no record", not 1970 — which would make the window
    // look expired and ask on the first page after a fresh install.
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
    expect(shouldAsk({ ...ready, ...after, now: NOW + 12 * 3_600_000 })).toBe(false);
    expect(shouldAsk({ ...ready, ...after, now: NOW + 26 * 3_600_000 })).toBe(true);
  });
});
