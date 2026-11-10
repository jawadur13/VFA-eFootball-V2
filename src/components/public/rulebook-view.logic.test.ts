import { describe, expect, it } from "vitest";
import { contentsLabel, ruleHeadingLevel } from "./rulebook-view.logic";

describe("ruleHeadingLevel", () => {
  it("starts at h2 because the page owns the h1", () => {
    expect(ruleHeadingLevel(0)).toBe(2);
    expect(ruleHeadingLevel(1)).toBe(3);
  });
  it("stops at h4 however deep the rule nests", () => {
    expect(ruleHeadingLevel(2)).toBe(4);
    expect(ruleHeadingLevel(7)).toBe(4);
  });
  it("never steps down by more than one level", () => {
    for (let d = 0; d < 6; d++) {
      expect(ruleHeadingLevel(d + 1) - ruleHeadingLevel(d)).toBeLessThanOrEqual(1);
    }
  });
});

describe("contentsLabel", () => {
  it("prefers the heading", () => {
    expect(contentsLabel({ heading: " Match rules ", body: "x" })).toBe("Match rules");
  });
  it("falls back to the start of the text, then a placeholder", () => {
    expect(contentsLabel({ heading: null, body: "a".repeat(60) })).toHaveLength(40);
    expect(contentsLabel({ heading: null, body: "  " })).toBe("Section");
  });
});
