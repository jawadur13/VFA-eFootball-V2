import { describe, expect, it } from "vitest";
import {
  OFF_SEASON_ROUTES,
  auctionSeasonNumber,
  offSeasonBody,
  offSeasonRoute,
} from "./off-season";

describe("offSeasonRoute", () => {
  it("points the four archive views at the matching archive page", () => {
    expect(offSeasonRoute("standings", "season-08")).toEqual({
      title: "Standings",
      archiveHref: "/seasons/season-08/standings",
    });
    expect(offSeasonRoute("results", "season-08").archiveHref).toBe("/seasons/season-08/results");
    expect(offSeasonRoute("stats", "season-08").archiveHref).toBe("/seasons/season-08/stats");
    expect(offSeasonRoute("competitions", "season-08").archiveHref).toBe(
      "/seasons/season-08/competitions",
    );
  });

  it("points matchday, fixtures and schedule at the season overview", () => {
    for (const route of ["matchday", "fixtures", "schedule"] as const) {
      expect(offSeasonRoute(route, "season-08").archiveHref).toBe("/seasons/season-08");
    }
  });

  it("falls back to the archive index when no season has finished", () => {
    for (const route of OFF_SEASON_ROUTES) {
      expect(offSeasonRoute(route, null).archiveHref).toBe("/seasons");
    }
  });

  it("names every page", () => {
    expect(OFF_SEASON_ROUTES.map((r) => offSeasonRoute(r, null).title)).toEqual([
      "Matchday",
      "Fixtures",
      "Results",
      "Schedule",
      "Standings",
      "Stats",
      "Competitions",
    ]);
  });
});

describe("auctionSeasonNumber", () => {
  it("reads the number out of the promo label", () => {
    expect(auctionSeasonNumber("S09")).toBe(9);
    expect(auctionSeasonNumber("S10")).toBe(10);
  });
  it("is null for a label with no number", () => {
    expect(auctionSeasonNumber("auction")).toBeNull();
  });
});

describe("offSeasonBody", () => {
  it("says the finished season is over and the next starts after the transfer window", () => {
    expect(offSeasonBody(8, 9)).toBe("Season 08 has finished · Season 09 starts after the transfer window");
  });
  it("never says yet", () => {
    expect(offSeasonBody(8, null)).not.toMatch(/yet/i);
    expect(offSeasonBody(null, 9)).not.toMatch(/yet/i);
    expect(offSeasonBody(null, null)).not.toMatch(/yet/i);
  });
  it("copes with missing numbers", () => {
    expect(offSeasonBody(8, null)).toBe(
      "Season 08 has finished · The next season starts after the transfer window",
    );
    expect(offSeasonBody(null, 9)).toBe("Season 09 starts after the transfer window");
    expect(offSeasonBody(null, null)).toBe("The next season starts after the transfer window");
  });
});
