import { describe, expect, it } from "vitest";
import { backTarget } from "./back-target";

describe("backTarget", () => {
  it("uses the page's own back link on its path", () => {
    expect(backTarget({ backHref: "/seasons/s7/results", path: "/matches/1" }, "/matches/1", "/results")).toBe(
      "/seasons/s7/results",
    );
  });
  it("falls back to the parent when the page names none", () => {
    expect(backTarget({ path: "/matches/1" }, "/matches/1", "/results")).toBe("/results");
    expect(backTarget(null, "/matches/1", "/results")).toBe("/results");
  });
  it("ignores a back link left by another path", () => {
    expect(backTarget({ backHref: "/x", path: "/matches/0" }, "/matches/1", "/results")).toBe("/results");
  });
  it("is null with nowhere to go", () => {
    expect(backTarget(null, "/", null)).toBeNull();
  });
});
