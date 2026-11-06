import { describe, expect, it } from "vitest";
import { CHAT_MOBILE_QUERY, isMobilePanel, viewportHeightPx } from "./chat-panel";

describe("viewportHeightPx", () => {
  it("rounds the height to whole pixels", () => {
    expect(viewportHeightPx(512.4)).toBe("512px");
    expect(viewportHeightPx(390)).toBe("390px");
  });
  it("is undefined when unknown or unusable", () => {
    expect(viewportHeightPx(null)).toBeUndefined();
    expect(viewportHeightPx(undefined)).toBeUndefined();
    expect(viewportHeightPx(0)).toBeUndefined();
    expect(viewportHeightPx(Number.NaN)).toBeUndefined();
    expect(viewportHeightPx(-5)).toBeUndefined();
  });
});

describe("isMobilePanel", () => {
  it("is modal only when the media query matches", () => {
    expect(isMobilePanel(true)).toBe(true);
    expect(isMobilePanel(false)).toBe(false);
    expect(isMobilePanel(null)).toBe(false);
  });
  it("uses a breakpoint just under sm", () => {
    expect(CHAT_MOBILE_QUERY).toBe("(max-width: 639.98px)");
  });
});
