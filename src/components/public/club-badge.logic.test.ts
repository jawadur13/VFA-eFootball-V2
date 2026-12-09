import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { badgeFontSize, crestSource, crestWatch, imageFailed, THUMB_MAX_SIZE } from "./club-badge.logic";

describe("badgeFontSize", () => {
  it("scales with the badge", () => {
    expect(badgeFontSize(28)).toBeLessThan(badgeFontSize(64));
    expect(badgeFontSize(64)).toBeLessThan(badgeFontSize(96));
  });
  it("never goes below a legible floor on tiny badges", () => {
    expect(badgeFontSize(14)).toBeGreaterThanOrEqual(8);
    expect(badgeFontSize(20)).toBeGreaterThanOrEqual(8);
  });
  it("is a whole pixel value", () => {
    expect(Number.isInteger(badgeFontSize(28))).toBe(true);
    expect(Number.isInteger(badgeFontSize(41))).toBe(true);
  });
  it("leaves room for two letters inside the shield", () => {
    for (const size of [20, 28, 40, 64, 96]) expect(badgeFontSize(size)).toBeLessThanOrEqual(size * 0.4);
  });
});

describe("imageFailed", () => {
  it("is true for an image that finished with no pixels", () => {
    expect(imageFailed({ complete: true, naturalWidth: 0 })).toBe(true);
  });
  it("ignores the no-pixels check for SVG sources (onError still applies)", () => {
    expect(imageFailed({ complete: true, naturalWidth: 0 }, "https://x.supabase.co/crest.svg")).toBe(false);
    expect(imageFailed({ complete: true, naturalWidth: 0 }, "/crests/a.SVG?v=2")).toBe(false);
    expect(imageFailed({ complete: true, naturalWidth: 0 }, "/crest.svg#x")).toBe(false);
    expect(imageFailed({ complete: true, naturalWidth: 0 }, "/crest.png?f=a.svg")).toBe(true);
  });
  it("is false while loading or after a good load", () => {
    expect(imageFailed({ complete: false, naturalWidth: 0 })).toBe(false);
    expect(imageFailed({ complete: true, naturalWidth: 512 })).toBe(false);
  });
});

describe("crestWatch", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("does not start until the crest is seen", () => {
    const fired = vi.fn();
    crestWatch(fired, 4000);
    vi.advanceTimersByTime(10_000);
    expect(fired).not.toHaveBeenCalled();
  });

  it("fires once after the timeout once seen", () => {
    const fired = vi.fn();
    const watch = crestWatch(fired, 4000);
    watch.seen();
    watch.seen();
    vi.advanceTimersByTime(3999);
    expect(fired).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fired).toHaveBeenCalledTimes(1);
  });

  it("an earlier stop (load) cancels it", () => {
    const fired = vi.fn();
    const watch = crestWatch(fired, 4000);
    watch.seen();
    vi.advanceTimersByTime(1000);
    watch.stop();
    vi.advanceTimersByTime(10_000);
    expect(fired).not.toHaveBeenCalled();
  });
});

describe("crestSource", () => {
  const thumbs = { "https://x/crest.png": "https://x/crest-thumb-ab12.webp" };

  it("uses the small copy for a badge up to 96 px", () => {
    expect(crestSource("https://x/crest.png", 40, thumbs, false)).toBe("https://x/crest-thumb-ab12.webp");
    expect(crestSource("https://x/crest.png", THUMB_MAX_SIZE, thumbs, false)).toBe("https://x/crest-thumb-ab12.webp");
  });

  it("uses the original for a larger badge, a crest with no copy, or after the copy failed", () => {
    expect(crestSource("https://x/crest.png", 128, thumbs, false)).toBe("https://x/crest.png");
    expect(crestSource("https://x/other.png", 40, thumbs, false)).toBe("https://x/other.png");
    expect(crestSource("https://x/crest.png", 40, thumbs, true)).toBe("https://x/crest.png");
    expect(crestSource("https://x/crest.png", 40, {}, false)).toBe("https://x/crest.png");
  });
});
