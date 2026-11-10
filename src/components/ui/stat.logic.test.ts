import { describe, expect, it } from "vitest";
import { leaderValueClass, statValueClass } from "./stat.logic";

describe("statValueClass", () => {
  it("keeps the display size and the tone together in one string", () => {
    const c = statValueClass("gold");
    expect(c).toContain("text-stat");
    expect(c).toContain("text-gold");
    expect(c).toContain("tabular-nums");
    expect(c).toContain("font-display");
  });
  it("defaults to the plain foreground", () => {
    expect(statValueClass()).toContain("text-fg");
    expect(statValueClass("default")).toContain("text-fg");
  });
  it("maps each status tone", () => {
    expect(statValueClass("success")).toContain("text-success");
    expect(statValueClass("warning")).toContain("text-warning");
    expect(statValueClass("danger")).toContain("text-danger");
  });
});

describe("leaderValueClass", () => {
  it("never uses gold: a leader is not an honour", () => {
    expect(leaderValueClass(1)).not.toContain("text-gold");
    expect(leaderValueClass(2)).not.toContain("text-gold");
    expect(leaderValueClass(1)).toContain("text-fg");
    expect(leaderValueClass(2)).toContain("text-fg-body");
    expect(leaderValueClass(1)).toContain("tabular-nums");
  });
});
