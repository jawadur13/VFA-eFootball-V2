import { describe, expect, it } from "vitest";
import { parseOptionalInt, parseScore } from "@/lib/form-parse";

describe("parseOptionalInt", () => {
  it("reads whole numbers, trimmed", () => {
    expect(parseOptionalInt("7")).toBe(7);
    expect(parseOptionalInt("  12 ")).toBe(12);
    expect(parseOptionalInt("0")).toBe(0);
  });

  it("treats blank and missing as no value", () => {
    expect(parseOptionalInt("")).toBeNull();
    expect(parseOptionalInt("   ")).toBeNull();
    expect(parseOptionalInt(null)).toBeNull();
  });

  it("rejects what is not a whole number", () => {
    expect(parseOptionalInt("1.5")).toBeNull();
    expect(parseOptionalInt("abc")).toBeNull();
    expect(parseOptionalInt("12px")).toBeNull();
    expect(parseOptionalInt(new File([""], "x.txt"))).toBeNull();
  });

  it("allows a negative number; callers that cannot take one use parseScore", () => {
    expect(parseOptionalInt("-3")).toBe(-3);
  });
});

describe("parseScore", () => {
  it("reads zero and positive whole numbers", () => {
    expect(parseScore("0")).toBe(0);
    expect(parseScore(" 4 ")).toBe(4);
  });

  it("treats blank and missing as no score", () => {
    expect(parseScore("")).toBeNull();
    expect(parseScore(null)).toBeNull();
  });

  it("rejects negatives, fractions and text", () => {
    expect(parseScore("-1")).toBeNull();
    expect(parseScore("2.5")).toBeNull();
    expect(parseScore("two")).toBeNull();
  });
});
