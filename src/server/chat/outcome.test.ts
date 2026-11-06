import { describe, expect, it } from "vitest";
import { settle, SAFETY_REFUSAL, isReasonCode } from "./outcome";
import type { StreamEnd } from "./gemini";

/**
 * What an answer counts as, once the stream has ended (audit CHAT-2).
 * One function decides it for the wire (what the visitor's panel shows) and
 * for the log (what the admin reads), so the two cannot disagree.
 */

const end = (over: Partial<StreamEnd> = {}): StreamEnd => ({
  usage: null,
  finishReason: "STOP",
  stop: null,
  detail: null,
  ...over,
});

describe("settle", () => {
  it("a clean finish with text is answered", () => {
    expect(settle("Blaze Dominion.", end(), { aborted: false, broke: null })).toEqual({
      outcome: "answered",
      reason: null,
      extraText: null,
    });
  });

  it("a stall with some text is partial, and says why", () => {
    const r = settle("Half", end({ stop: "timeout", finishReason: null }), {
      aborted: false,
      broke: null,
    });
    expect(r.outcome).toBe("partial");
    expect(r.reason).toBe("cut_off:timeout");
  });

  it("a length or safety stop after some text is partial", () => {
    expect(
      settle("Long", end({ stop: "length", finishReason: "MAX_TOKENS" }), {
        aborted: false,
        broke: null,
      }).reason,
    ).toBe("cut_off:length");
    expect(
      settle("Hm", end({ stop: "safety", finishReason: "SAFETY" }), { aborted: false, broke: null })
        .outcome,
    ).toBe("partial");
  });

  it("a safety stop with no text is a refusal, with a sentence to show", () => {
    const r = settle("", end({ stop: "safety", finishReason: "SAFETY" }), {
      aborted: false,
      broke: null,
    });
    expect(r.outcome).toBe("refused");
    expect(r.reason).toBe("safety");
    expect(r.extraText).toBe(SAFETY_REFUSAL);
  });

  it("nothing at all is an error", () => {
    const r = settle("", end({ stop: "timeout", finishReason: null }), {
      aborted: false,
      broke: null,
    });
    expect(r.outcome).toBe("error");
    expect(r.reason).toBe("empty:timeout");
  });

  it("the visitor stopping it is partial, or an error if nothing had arrived", () => {
    expect(settle("So far", end({ stop: "aborted" }), { aborted: true, broke: null }).outcome).toBe(
      "partial",
    );
    expect(settle("", null, { aborted: true, broke: null }).outcome).toBe("error");
  });

  it("an exception mid-stream is partial, and its text never reaches the reason", () => {
    const r = settle("So far", null, {
      aborted: false,
      broke: new Error("https://x?key=AIzaSyABCDEF1234567890abcdef_-xyz hang up"),
    });
    expect(r.outcome).toBe("partial");
    expect(r.reason).toBe("cut_off:stream_error");
  });

  it("every reason settle can produce is on the fixed list", () => {
    const stops = ["timeout", "aborted", "length", "safety", "upstream_error", "other", "no_finish", null] as const;
    for (const stop of stops) {
      for (const text of ["", "some"]) {
        for (const flags of [{ aborted: false, broke: null }, { aborted: true, broke: null }, { aborted: false, broke: new Error("x") }]) {
          const r = settle(text, end({ stop, finishReason: "WHATEVER", detail: "secret detail" }), flags);
          if (r.reason !== null) expect(isReasonCode(r.reason)).toBe(true);
        }
      }
    }
    expect(isReasonCode("TypeError: fetch failed ?key=abc")).toBe(false);
  });

  it("the visitor's sentence never names the provider", () => {
    expect(SAFETY_REFUSAL).not.toMatch(/gemini|google|model/i);
  });
});
