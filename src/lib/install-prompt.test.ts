import { describe, it, expect } from "vitest";
import {
  shouldAsk,
  afterRefusal,
  SNOOZE_DAYS,
  REFUSALS_BEFORE_GIVING_UP,
  VIEWS_BEFORE_ASKING,
  type InstallState,
} from "./install-prompt";

const NOW = Date.UTC(2026, 7, 30);
const DAY = 86_400_000;

/** Somebody on a phone, third page, who has never been asked. */
const ready: InstallState = {
  standalone: false,
  phone: true,
  views: VIEWS_BEFORE_ASKING,
  snoozedAt: 0,
  refusals: 0,
  now: NOW,
};

describe("shouldAsk", () => {
  it("asks a phone visitor on their third page", () => {
    expect(shouldAsk(ready)).toBe(true);
  });

  it("says nothing on the first two", () => {
    expect(shouldAsk({ ...ready, views: 1 })).toBe(false);
    expect(shouldAsk({ ...ready, views: 2 })).toBe(false);
  });

  it("never asks somebody who already installed it", () => {
    // The one that would be absurd, so it is checked first and tested first.
    expect(shouldAsk({ ...ready, standalone: true })).toBe(false);
    // Even after a hundred pages.
    expect(shouldAsk({ ...ready, standalone: true, views: 100 })).toBe(false);
  });

  it("leaves desktops alone", () => {
    expect(shouldAsk({ ...ready, phone: false })).toBe(false);
  });

  it("stays quiet for two weeks after a no", () => {
    const snoozedAt = NOW - 13 * DAY;
    expect(shouldAsk({ ...ready, refusals: 1, snoozedAt })).toBe(false);
  });

  it("may ask again once the two weeks are up", () => {
    const snoozedAt = NOW - (SNOOZE_DAYS + 1) * DAY;
    expect(shouldAsk({ ...ready, refusals: 1, snoozedAt })).toBe(true);
  });

  it("gives up for good after three refusals, however long ago", () => {
    const longAgo = NOW - 365 * DAY;
    expect(
      shouldAsk({ ...ready, refusals: REFUSALS_BEFORE_GIVING_UP, snoozedAt: longAgo }),
    ).toBe(false);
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
    expect(afterRefusal(1, NOW)).toEqual({ refusals: 2, snoozedAt: NOW });
  });

  it("jumps straight to the end when asked to", () => {
    expect(afterRefusal(0, NOW, true)).toEqual({
      refusals: REFUSALS_BEFORE_GIVING_UP,
      snoozedAt: NOW,
    });
  });

  it("produces a state that shouldAsk then refuses", () => {
    const after = afterRefusal(REFUSALS_BEFORE_GIVING_UP - 1, NOW);
    expect(shouldAsk({ ...ready, ...after, now: NOW + 400 * DAY })).toBe(false);
  });
});
