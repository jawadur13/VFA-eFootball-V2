import { describe, expect, it } from "vitest";
import { chatLauncherHidden, scrollAway } from "./chat-visibility";

describe("chatLauncherHidden", () => {
  it.each(["/standings", "/stats", "/auction", "/seasons/season-08/standings", "/seasons/season-08/stats"])("hides on %s", (p) =>
    expect(chatLauncherHidden(p)).toBe(true));
  it.each(["/", "/news", "/auction-rule", "/seasons/season-08", "/teams/x"])("shows on %s", (p) =>
    expect(chatLauncherHidden(p)).toBe(false));
});

describe("scrollAway", () => {
  const at = (last: number, away = false) => ({ last, away });
  it("ignores jitter under 8px", () => {
    expect(scrollAway(at(500), 505)).toEqual(at(500));
    expect(scrollAway(at(500, true), 494)).toEqual(at(500, true));
  });
  it("hides on a real scroll down past the top", () => {
    expect(scrollAway(at(500), 520)).toEqual(at(520, true));
  });
  it("shows again on a real scroll up", () => {
    expect(scrollAway(at(500, true), 480)).toEqual(at(480, false));
  });
  it("always shows near the top", () => {
    expect(scrollAway(at(100, true), 103)).toEqual(at(103, false));
  });
});
