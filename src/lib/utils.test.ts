import { describe, expect, it } from "vitest";
import { slugify } from "@/lib/utils";
import { teamInitials, outcome } from "@/lib/competitions";

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("VFA Premier League")).toBe("vfa-premier-league");
  });

  it("strips punctuation and collapses separators", () => {
    expect(slugify("  Red   Lions' F.C.!  ")).toBe("red-lions-fc");
  });

  it("never leaves leading or trailing hyphens", () => {
    expect(slugify("--Crown Cup--")).toBe("crown-cup");
  });
});

describe("teamInitials", () => {
  it("takes the first letter of the first two words", () => {
    expect(teamInitials("Red Lions")).toBe("RL");
  });

  it("handles a single word", () => {
    expect(teamInitials("Rangers")).toBe("R");
  });
});

describe("outcome", () => {
  it("reads from the team's own perspective", () => {
    expect(outcome(3, 1)).toBe("W");
    expect(outcome(1, 1)).toBe("D");
    expect(outcome(0, 2)).toBe("L");
  });
});
