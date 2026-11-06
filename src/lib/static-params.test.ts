import { describe, expect, it } from "vitest";
import { NO_PARAM, atLeastOne, isNoParam } from "./static-params";

describe("atLeastOne", () => {
  it("returns the list untouched when it has entries", () => {
    expect(atLeastOne([{ slug: "a" }], "slug")).toEqual([{ slug: "a" }]);
  });
  it("returns one placeholder when empty", () => {
    expect(atLeastOne([], "id")).toEqual([{ id: NO_PARAM }]);
  });
  it("recognises the placeholder, which is neither a slug nor a uuid", () => {
    expect(isNoParam(NO_PARAM)).toBe(true);
    expect(isNoParam("apex-aces")).toBe(false);
    expect(NO_PARAM).not.toMatch(/^[a-z0-9-]+$/);
  });
});
