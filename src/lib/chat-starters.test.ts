import { describe, it, expect } from "vitest";
import { pickStarters, STARTERS, type Starter } from "./chat-starters";

/**
 * The suggestions in the empty panel.
 *
 * Two things are worth testing and they are not the obvious one. Whether the
 * questions are *good* is a judgement no test makes. Whether four of them come
 * back, from four different categories, every time — that is the behaviour the
 * panel depends on, and it is the thing a careless edit to the pool would break
 * silently.
 */

describe("the pool", () => {
  it("has enough questions to be worth rotating", () => {
    // Four are shown. A pool of a dozen would repeat within two visits, which
    // is the failure this whole design exists to avoid.
    expect(STARTERS.length).toBeGreaterThan(40);
  });

  it("has at least four categories, because four are shown", () => {
    const categories = new Set(STARTERS.map((s) => s.category));
    expect(categories.size).toBeGreaterThanOrEqual(4);
  });

  it("has no duplicate questions", () => {
    const texts = STARTERS.map((s) => s.text);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it("asks a question in every one of them", () => {
    // A suggestion that is not a question reads as a heading, and tapping it
    // sends something the assistant has to interpret rather than answer.
    for (const starter of STARTERS) {
      expect(starter.text.length).toBeGreaterThan(10);
      expect(
        starter.text.endsWith("?") || starter.text.endsWith("."),
        `not a sentence: ${starter.text}`,
      ).toBe(true);
    }
  });

  it("keeps them short enough to read at a glance", () => {
    for (const starter of STARTERS) {
      expect(starter.text.length, starter.text).toBeLessThan(70);
    }
  });
});

describe("picking four", () => {
  it("returns four", () => {
    expect(pickStarters()).toHaveLength(4);
  });

  it("takes them from four different categories", () => {
    // Run it enough times that a same-category pair would have shown up.
    for (let i = 0; i < 200; i++) {
      const picked = pickStarters();
      const categories = new Set(picked.map((s) => s.category));
      expect(categories.size).toBe(4);
    }
  });

  it("never repeats a question within one set", () => {
    for (let i = 0; i < 200; i++) {
      const texts = pickStarters().map((s) => s.text);
      expect(new Set(texts).size).toBe(4);
    }
  });

  it("does not show the same four twice in a row, in practice", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      seen.add(
        pickStarters()
          .map((s) => s.text)
          .sort()
          .join("|"),
      );
    }
    // Twenty draws from a pool this size landing on fewer than five distinct
    // sets would mean the randomness is not reaching the pool.
    expect(seen.size).toBeGreaterThan(5);
  });

  it("is deterministic when the randomness is", () => {
    const fixed = () => 0;
    expect(pickStarters(4, fixed)).toEqual(pickStarters(4, fixed));
  });

  it("still returns four when the pool has fewer categories than that", () => {
    // The fallback path. A trimmed pool must not quietly return three.
    const thin: Starter[] = [
      { text: "One?", category: "records" },
      { text: "Two?", category: "records" },
      { text: "Three?", category: "trivia" },
      { text: "Four?", category: "trivia" },
      { text: "Five?", category: "trivia" },
    ];
    const picked = pickStarters(4, Math.random, thin);
    expect(picked).toHaveLength(4);
    expect(new Set(picked.map((s) => s.text)).size).toBe(4);
  });

  it("returns everything it has rather than looping when the pool is tiny", () => {
    const two: Starter[] = [
      { text: "One?", category: "records" },
      { text: "Two?", category: "trivia" },
    ];
    expect(pickStarters(4, Math.random, two)).toHaveLength(2);
  });
});
