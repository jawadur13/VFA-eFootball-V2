import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DESIGN_RADII, DESIGN_SHADOWS, DESIGN_TEXT_SIZES, cn, slugify } from "@/lib/utils";
import { teamInitials, outcome } from "@/lib/competitions";

describe("cn — design-system class names", () => {
  it("knows every --text-* and --shadow-e* defined in globals.css", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const names = (prefix: string) => [
      ...new Set([...css.matchAll(new RegExp(`^\\s*--${prefix}-([a-z0-9]+):`, "gm"))].map((m) => m[1])),
    ];
    expect([...DESIGN_TEXT_SIZES].sort()).toEqual(names("text").sort());
    // :root also defines the raw --shadow-1..3; @theme exposes them as e1..e3.
    expect([...DESIGN_SHADOWS].sort()).toEqual(names("shadow").filter((n) => n.startsWith("e")).sort());
  });

  it("keeps a custom text size when a text colour follows", () => {
    expect(cn("text-body", "text-fg-muted")).toBe("text-body text-fg-muted");
    expect(cn("text-fg-muted", "text-body")).toBe("text-fg-muted text-body");
  });

  it("registers every custom size from @theme", () => {
    for (const size of ["display", "title", "subtitle", "body", "small", "score", "stat", "rank"]) {
      expect(cn(`text-${size}`, "text-fg")).toBe(`text-${size} text-fg`);
    }
  });

  it("lets a later custom size replace an earlier one", () => {
    expect(cn("text-small", "text-body")).toBe("text-body");
    expect(cn("text-sm", "text-body")).toBe("text-body");
    expect(cn("text-title", "text-2xl")).toBe("text-2xl");
  });

  it("keeps a leading-* that a later size would not override in v4 CSS", () => {
    expect(cn("text-body leading-none", "text-small")).toBe("leading-none text-small");
    expect(cn("leading-none", "text-sm")).toBe("leading-none text-sm");
    expect(cn("leading-none", "leading-tight")).toBe("leading-tight");
  });

  it("still dedupes text colours", () => {
    expect(cn("text-fg", "text-fg-muted")).toBe("text-fg-muted");
  });

  it("treats e1–e3 as shadows", () => {
    expect(cn("shadow-e1", "shadow-e2")).toBe("shadow-e2");
    expect(cn("shadow-e1", "shadow-lg")).toBe("shadow-lg");
    expect(cn("shadow-e3", "shadow-brand/20")).toBe("shadow-e3 shadow-brand/20");
  });

  it("dedupes radii", () => {
    expect(cn("rounded-xl", "rounded-2xl")).toBe("rounded-2xl");
    expect(cn("rounded-lg", "rounded-md")).toBe("rounded-md");
  });

  it("knows every non-t-shirt --radius-* role defined in globals.css", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const roles = [
      ...new Set([...css.matchAll(/^\s*--radius-([a-z0-9]+):/gm)].map((m) => m[1])),
    ].filter((n) => !/^(\d?x?s|sm|md|lg|\d?xl)$/.test(n));
    expect([...DESIGN_RADII].sort()).toEqual(roles.sort());
  });

  it("treats the radius roles as radii", () => {
    expect(cn("rounded-xl", "rounded-card")).toBe("rounded-card");
    expect(cn("rounded-card", "rounded-xl")).toBe("rounded-xl");
    expect(cn("rounded-md", "rounded-control")).toBe("rounded-control");
    expect(cn("rounded-2xl", "rounded-sheet")).toBe("rounded-sheet");
    expect(cn("rounded-control", "rounded-sheet")).toBe("rounded-sheet");
    // A side or corner role still layers over the whole-box one.
    expect(cn("rounded-card", "rounded-t-sheet")).toBe("rounded-card rounded-t-sheet");
  });

  it("dedupes font families including font-display", () => {
    expect(cn("font-display", "font-sans")).toBe("font-sans");
    expect(cn("font-display", "font-bold")).toBe("font-display font-bold");
  });

  it("dedupes colour tokens", () => {
    expect(cn("bg-bg-elev", "bg-bg-raised")).toBe("bg-bg-raised");
  });
});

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
