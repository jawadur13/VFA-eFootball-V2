import { describe, it, expect } from "vitest";
import { seasonsSubtitle, toWords } from "./chat-subtitle";

describe("seasonsSubtitle", () => {
  it("spells the count out", () => {
    expect(seasonsSubtitle(8)).toBe("Eight seasons of it, off by heart.");
    expect(seasonsSubtitle(12)).toBe("Twelve seasons of it, off by heart.");
  });
  it("is singular for one", () => {
    expect(seasonsSubtitle(1)).toBe("One season of it, off by heart.");
  });
  it("uses digits past twenty", () => {
    expect(toWords(21)).toBe("21");
    expect(seasonsSubtitle(21)).toBe("21 seasons of it, off by heart.");
  });
  it("does not state a number it does not have", () => {
    expect(seasonsSubtitle(null)).toBe("Every season of it, off by heart.");
    expect(seasonsSubtitle(0)).toBe("Every season of it, off by heart.");
  });
});
