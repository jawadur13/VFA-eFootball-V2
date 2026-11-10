import { describe, expect, it } from "vitest";
import { needsFade, revealScrollLeft } from "./toggle-chip.logic";

describe("needsFade", () => {
  it("is off when the row fits", () => {
    expect(needsFade({ scrollLeft: 0, clientWidth: 300, scrollWidth: 300 })).toBe(false);
    expect(needsFade({ scrollLeft: 0, clientWidth: 300, scrollWidth: 300.5 })).toBe(false);
  });
  it("is on when the row overflows and there is more to the right", () => {
    expect(needsFade({ scrollLeft: 0, clientWidth: 300, scrollWidth: 600 })).toBe(true);
    expect(needsFade({ scrollLeft: 100, clientWidth: 300, scrollWidth: 600 })).toBe(true);
  });
  it("is off once scrolled to the end (sub-pixel tolerant)", () => {
    expect(needsFade({ scrollLeft: 300, clientWidth: 300, scrollWidth: 600 })).toBe(false);
    expect(needsFade({ scrollLeft: 299.4, clientWidth: 300, scrollWidth: 600 })).toBe(false);
  });
});

describe("revealScrollLeft", () => {
  const view = { scrollLeft: 0, clientWidth: 300 };
  it("leaves a visible chip alone", () => {
    expect(revealScrollLeft({ left: 20, width: 80 }, view)).toBe(0);
  });
  it("scrolls right so a chip past the edge is fully visible, with a margin", () => {
    expect(revealScrollLeft({ left: 400, width: 80 }, view, 16)).toBe(400 + 80 - 300 + 16);
  });
  it("scrolls left for a chip before the view", () => {
    expect(revealScrollLeft({ left: 50, width: 80 }, { scrollLeft: 200, clientWidth: 300 }, 16)).toBe(34);
  });
  it("never goes below zero", () => {
    expect(revealScrollLeft({ left: 4, width: 80 }, { scrollLeft: 200, clientWidth: 300 }, 16)).toBe(0);
  });
});
