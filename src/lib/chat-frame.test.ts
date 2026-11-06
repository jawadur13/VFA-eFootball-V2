import { describe, expect, it } from "vitest";
import { endFrame, splitFrame, FRAME_MARK, clean } from "./chat-frame";

/**
 * The chat response body: the answer as plain text, then one control line
 * after a NUL, which no answer contains (the server strips it from model text).
 */

describe("endFrame", () => {
  it("is a NUL followed by one line of JSON", () => {
    expect(endFrame({ outcome: "answered", sig: "abc" })).toBe(
      '\u0000{"type":"end","outcome":"answered","sig":"abc"}',
    );
  });

  it("leaves sig out when there is none", () => {
    expect(endFrame({ outcome: "error" })).toBe('\u0000{"type":"end","outcome":"error"}');
  });
});

describe("splitFrame", () => {
  it("separates the answer from its control frame", () => {
    const body = "Blaze Dominion won." + endFrame({ outcome: "answered", sig: "s" });
    expect(splitFrame(body)).toEqual({
      text: "Blaze Dominion won.",
      end: { type: "end", outcome: "answered", sig: "s" },
    });
  });

  it("has no frame yet while the answer is still arriving", () => {
    expect(splitFrame("Blaze Dom")).toEqual({ text: "Blaze Dom", end: null });
  });

  it("does not show a half-arrived frame as text", () => {
    expect(splitFrame('Done.\u0000{"type":"en')).toEqual({ text: "Done.", end: null });
  });

  it("ignores a frame that is not one of ours", () => {
    expect(splitFrame('Done.\u0000{"type":"other"}').end).toBeNull();
    expect(splitFrame('Done.\u0000{"type":"end","outcome":"weird"}').end).toBeNull();
  });

  it("uses the mark the server writes", () => {
    expect(FRAME_MARK).toBe("\u0000");
  });
});

describe("clean", () => {
  it("removes NULs from model text so it cannot start a frame", () => {
    expect(clean("a\u0000b")).toBe("ab");
  });
});
