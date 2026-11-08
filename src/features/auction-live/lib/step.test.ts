import { describe, expect, it } from "vitest";
import { parseStepCR } from "./step";

describe("parseStepCR", () => {
  it("converts CR with one decimal to tenths", () => {
    expect(parseStepCR("0.2")).toBe(2);
    expect(parseStepCR("5")).toBe(50);
    expect(parseStepCR("1.0")).toBe(10);
    expect(parseStepCR(" 0.5 ")).toBe(5);
  });
  it("rejects more than one decimal and non-numbers", () => {
    expect(parseStepCR("0.25")).toBeNull();
    expect(parseStepCR("abc")).toBeNull();
    expect(parseStepCR("")).toBeNull();
    expect(parseStepCR("-1")).toBeNull();
  });
});
