import { describe, expect, it } from "vitest";
import { pageCount, pageLabel } from "./pagination.logic";

describe("pageCount", () => {
  it("rounds up and never goes below one", () => {
    expect(pageCount(0, 40)).toBe(1);
    expect(pageCount(40, 40)).toBe(1);
    expect(pageCount(41, 40)).toBe(2);
    expect(pageCount(209, 40)).toBe(6);
  });
});

describe("pageLabel", () => {
  it("says x of y when the total is known", () => {
    expect(pageLabel(2, 6)).toBe("Page 2 of 6");
    expect(pageLabel(2)).toBe("Page 2");
  });
});
