import { describe, expect, it } from "vitest";
import { matchesPlayer } from "./pool";

describe("matchesPlayer", () => {
  it("ignores accents and case", () => {
    expect(matchesPlayer("Agüero", "aguero")).toBe(true);
    expect(matchesPlayer("Sergio Agüero", "AGÜERO")).toBe(true);
    expect(matchesPlayer("Erling Haaland", "haaland")).toBe(true);
  });
  it("does not forgive a missing letter", () => {
    expect(matchesPlayer("Erling Haaland", "haland")).toBe(false);
  });
  it("matches every word anywhere in the name", () => {
    expect(matchesPlayer("Erling Haaland", "haaland erl")).toBe(true);
    expect(matchesPlayer("Erling Haaland", "haaland messi")).toBe(false);
  });
  it("treats an empty or blank search as a match", () => {
    expect(matchesPlayer("Anyone", "")).toBe(true);
    expect(matchesPlayer("Anyone", "   ")).toBe(true);
  });
  it("copes with a missing name", () => {
    expect(matchesPlayer(undefined, "a")).toBe(false);
    expect(matchesPlayer(undefined, "")).toBe(true);
  });
});
