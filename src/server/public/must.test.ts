import { describe, it, expect } from "vitest";
import { must, mustMaybe } from "./must";

describe("must", () => {
  it("returns data", () => expect(must({ data: [1], error: null })).toEqual([1]));
  it("throws on error so the cache never stores the failure", () =>
    expect(() => must({ data: null, error: { message: "timeout" } })).toThrow("timeout"));
  it("treats null data without error as empty list", () =>
    expect(must({ data: null, error: null })).toEqual([]));
});
describe("mustMaybe", () => {
  it("allows null", () => expect(mustMaybe({ data: null, error: null })).toBeNull());
  it("still throws on error", () =>
    expect(() => mustMaybe({ data: null, error: { message: "x" } })).toThrow());
});
