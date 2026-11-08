import { describe, expect, it } from "vitest";
import { chatLauncherHidden } from "./chat-visibility";

describe("chatLauncherHidden", () => {
  it.each(["/standings", "/stats", "/auction", "/seasons/season-08/standings", "/seasons/season-08/stats"])("hides on %s", (p) =>
    expect(chatLauncherHidden(p)).toBe(true));
  it.each(["/", "/news", "/auction-rule", "/seasons/season-08", "/teams/x"])("shows on %s", (p) =>
    expect(chatLauncherHidden(p)).toBe(false));
});
