import { describe, expect, it } from "vitest";
import { phraseMatches } from "./confirm-phrase";

describe("phraseMatches", () => {
  it("passes when no phrase is required", () => {
    expect(phraseMatches(undefined, "")).toBe(true);
    expect(phraseMatches("", "anything")).toBe(true);
  });

  it("requires the phrase, ignoring case and surrounding space", () => {
    expect(phraseMatches("DELETE", "")).toBe(false);
    expect(phraseMatches("DELETE", "delet")).toBe(false);
    expect(phraseMatches("DELETE", "delete")).toBe(true);
    expect(phraseMatches("DELETE", "  Delete  ")).toBe(true);
    expect(phraseMatches(" Season 08 ", "season 08")).toBe(true);
  });

  it("does not ignore inner differences", () => {
    expect(phraseMatches("SEASON 08", "SEASON08")).toBe(false);
  });
});
