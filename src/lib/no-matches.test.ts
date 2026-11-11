import { describe, expect, it } from "vitest";
import { noMatchesCopy, shownQuery } from "./no-matches";

describe("shownQuery", () => {
  it("trims and collapses the spacing the visitor typed", () => {
    expect(shownQuery("  real   madrid ")).toBe("real madrid");
  });

  it("keeps a normal query whole", () => {
    expect(shownQuery("Agüero")).toBe("Agüero");
  });

  it("cuts a very long query with an ellipsis, so the message stays a message", () => {
    const long = "a".repeat(200);
    const shown = shownQuery(long);
    expect(shown.length).toBe(61);
    expect(shown.endsWith("…")).toBe(true);
  });
});

describe("noMatchesCopy", () => {
  it("names the thing that was searched for, in English", () => {
    const copy = noMatchesCopy({ noun: "players", query: "haland", lang: "en" });
    expect(copy.title).toBe("No players match “haland”.");
    expect(copy.hint).toBe("Try fewer letters or check spelling.");
    expect(copy.clear).toBe("Clear search");
  });

  it("has a generic form", () => {
    expect(noMatchesCopy({ query: "zzz", lang: "en" }).title).toBe("Nothing matches “zzz”.");
  });

  it("says matches differently, so it never reads 'No matches match'", () => {
    expect(noMatchesCopy({ noun: "matches", query: "x", lang: "en" }).title).toBe(
      "No matches found for “x”.",
    );
  });

  it("adds the other-filters note only when other filters are on", () => {
    expect(noMatchesCopy({ noun: "clubs", query: "x", lang: "en" }).hint).toBe(
      "Try fewer letters or check spelling.",
    );
    expect(noMatchesCopy({ noun: "clubs", query: "x", lang: "en", filtered: true }).hint).toBe(
      "Try fewer letters or check spelling. Other filters are still on.",
    );
  });

  it("speaks Bangla, with the query left as typed", () => {
    const copy = noMatchesCopy({ noun: "players", query: "haland", lang: "bn", filtered: true });
    expect(copy.title).toBe("“haland”-এর সঙ্গে কোনো প্লেয়ার মেলেনি।");
    expect(copy.hint).toBe("কম অক্ষর লিখে দেখুন বা বানান মিলিয়ে নিন। অন্য ফিল্টারগুলোও চালু আছে।");
    expect(copy.clear).toBe("সার্চ মুছুন");
  });

  it("has Bangla for every noun", () => {
    for (const noun of ["players", "clubs", "managers", "articles", "matches", "admins", "rules"] as const) {
      const bn = noMatchesCopy({ noun, query: "q", lang: "bn" }).title;
      expect(bn).toMatch(/মেলেনি।$/);
      expect(bn).not.toMatch(/[A-Za-z]{3,}/);
    }
    expect(noMatchesCopy({ query: "q", lang: "bn" }).title).toBe("“q”-এর সঙ্গে কিছুই মেলেনি।");
  });

  it("uses the shortened query", () => {
    const copy = noMatchesCopy({ query: "b".repeat(100), lang: "en" });
    expect(copy.title).toBe(`Nothing matches “${"b".repeat(60)}…”.`);
  });
});
