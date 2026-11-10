import { describe, expect, it } from "vitest";
import { fallbackSeasonSlug } from "./competition-route";

describe("fallbackSeasonSlug", () => {
  it("skips upcoming seasons and picks the newest played one", () => {
    expect(fallbackSeasonSlug([
      { slug: "season-09", status: "upcoming", number: 9 },
      { slug: "season-08", status: "completed", number: 8 },
      { slug: "season-07", status: "completed", number: 7 },
    ])).toBe("season-08");
  });
  it("prefers the active season", () => {
    expect(fallbackSeasonSlug([{ slug: "s-2", status: "active", number: 2 }, { slug: "s-1", status: "completed", number: 1 }])).toBe("s-2");
  });
  it("returns null when nothing has been played", () => {
    expect(fallbackSeasonSlug([{ slug: "s-1", status: "upcoming", number: 1 }])).toBeNull();
  });
});
