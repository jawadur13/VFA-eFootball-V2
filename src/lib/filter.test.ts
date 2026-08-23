import { describe, expect, it } from "vitest";
import { matchesText, normalise } from "./filter";

describe("normalise", () => {
  it("folds case", () => {
    expect(normalise("Real Madrid")).toBe("real madrid");
  });

  it("strips accents, so a name typed without them still matches", () => {
    // Club and player names carry them and keyboards often do not.
    expect(normalise("Atlético")).toBe("atletico");
    expect(normalise("Beşiktaş")).toBe("besiktas");
  });

  it("collapses spacing", () => {
    expect(normalise("  real   madrid ")).toBe("real madrid");
  });
});

describe("matchesText", () => {
  it("matches on part of a field", () => {
    expect(matchesText(["Real Madrid"], "mad")).toBe(true);
  });

  it("does not match what is not there", () => {
    expect(matchesText(["Real Madrid"], "barcelona")).toBe(false);
  });

  it("matches every word, in any order", () => {
    expect(matchesText(["Real Madrid"], "madrid real")).toBe(true);
  });

  it("lets words land in different fields", () => {
    // Searching a club and a competition together should narrow the list,
    // not find nothing because no single field holds both words.
    expect(matchesText(["Real Madrid", "Premier League"], "real premier")).toBe(true);
  });

  it("fails when only some of the words are there", () => {
    expect(matchesText(["Real Madrid"], "real barcelona")).toBe(false);
  });

  it("matches an accented value from an unaccented search and back", () => {
    expect(matchesText(["Atlético Madrid"], "atletico")).toBe(true);
    expect(matchesText(["Atletico Madrid"], "atlético")).toBe(true);
  });

  it("treats an empty search as no filter", () => {
    expect(matchesText(["Real Madrid"], "")).toBe(true);
    expect(matchesText(["Real Madrid"], "   ")).toBe(true);
  });

  it("ignores fields that are missing", () => {
    expect(matchesText([null, undefined, "Real Madrid"], "real")).toBe(true);
    expect(matchesText([null, undefined], "real")).toBe(false);
  });
});
