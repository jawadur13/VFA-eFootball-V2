import { describe, expect, it } from "vitest";
import { initialsOf } from "./player-avatar.logic";

describe("initialsOf", () => {
  it("takes the first letter of the first and last word", () => {
    expect(initialsOf("Lionel Andres Messi")).toBe("LM");
  });
  it("uses one letter for a single word", () => {
    expect(initialsOf("Pele")).toBe("P");
  });
  it("ignores extra spaces and uppercases", () => {
    expect(initialsOf("  jawad   rafid ")).toBe("JR");
  });
  it("is empty for an empty name", () => {
    expect(initialsOf("  ")).toBe("");
  });
});
