import { describe, expect, it } from "vitest";
import { backToTopShown } from "./back-to-top.logic";

describe("backToTopShown", () => {
  it("only past one and a half screens", () => {
    expect(backToTopShown(0, 800)).toBe(false);
    expect(backToTopShown(1200, 800)).toBe(false);
    expect(backToTopShown(1201, 800)).toBe(true);
  });
  it("never with no viewport (not measured yet)", () => {
    expect(backToTopShown(5000, 0)).toBe(false);
  });
});
