import { describe, expect, it } from "vitest";
import {
  SITE_GROUPS,
  activeClubs,
  archivePin,
  auctionEntry,
  auctionStrip,
  isActiveHref,
  matchCrumbs,
  seasonCrumbs,
} from "./nav-model";

describe("auctionStrip", () => {
  it("says starting soon while the auction is in setup", () => {
    expect(auctionStrip("setup")).toEqual({ label: "S09 Auction · Starting soon", live: false });
  });
  it("says LIVE while live or paused", () => {
    expect(auctionStrip("live")).toEqual({ label: "Auction LIVE", live: true });
    expect(auctionStrip("paused")).toEqual({ label: "Auction LIVE", live: true });
  });
  it("shows nothing when finished or unknown", () => {
    expect(auctionStrip("finished")).toBeNull();
    expect(auctionStrip(null)).toBeNull();
  });
});

describe("auctionEntry", () => {
  it("links to the live auction with a status while one exists", () => {
    expect(auctionEntry("setup")).toEqual({ href: "/auction", status: "Starting soon", live: false });
    expect(auctionEntry("live")).toEqual({ href: "/auction", status: "LIVE", live: true });
    expect(auctionEntry("paused")).toEqual({ href: "/auction", status: "Paused", live: true });
    expect(auctionEntry("finished")).toEqual({ href: "/auction", status: "Finished", live: false });
  });
  it("falls back to the rules page when there is no auction", () => {
    expect(auctionEntry(null)).toEqual({ href: "/auction-rule", status: "Rules", live: false });
  });
});

describe("isActiveHref", () => {
  it("matches the page and its children only", () => {
    expect(isActiveHref("/teams", "/teams")).toBe(true);
    expect(isActiveHref("/teams/blaze", "/teams")).toBe(true);
    expect(isActiveHref("/teamsx", "/teams")).toBe(false);
    expect(isActiveHref("/anything", "/")).toBe(false);
    expect(isActiveHref("/", "/")).toBe(true);
  });
});

describe("SITE_GROUPS", () => {
  it("is Matches / Tables / The league with unique links", () => {
    expect(SITE_GROUPS.map((g) => g.heading)).toEqual(["Matches", "Tables", "The league"]);
    const hrefs = SITE_GROUPS.flatMap((g) => g.links.map((l) => l.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs).not.toContain("/auction");
  });
});

describe("activeClubs", () => {
  it("drops retired clubs and keeps the order", () => {
    const clubs = [
      { slug: "a", retired: false },
      { slug: "b", retired: true },
      { slug: "c", retired: false },
    ];
    expect(activeClubs(clubs).map((c) => c.slug)).toEqual(["a", "c"]);
  });
});

describe("archivePin", () => {
  const seasons = [
    { slug: "season-09", name: "Season 09", status: "upcoming", number: 9 },
    { slug: "season-08", name: "Season 08", status: "completed", number: 8 },
    { slug: "season-07", name: "Season 07", status: "completed", number: 7 },
  ];
  it("pins the latest completed season off-season", () => {
    expect(archivePin(seasons)).toEqual({ href: "/seasons/season-08", label: "Season 08 archive" });
  });
  it("pins nothing while a season is active", () => {
    expect(archivePin([{ slug: "s", name: "S", status: "active", number: 10 }, ...seasons])).toBeNull();
  });
  it("pins nothing when no season has completed", () => {
    expect(archivePin([seasons[0]])).toBeNull();
  });
});

describe("matchCrumbs", () => {
  const match = {
    seasonSlug: "season-08",
    seasonName: "Season 08",
    competitionName: "VFA Premier League",
    competitionSlug: "vpl",
    homeName: "Blaze",
    awayName: null,
  };
  it("goes through the live results page for the current season", () => {
    expect(matchCrumbs(match, "season-08")).toEqual([
      { label: "Results", href: "/results" },
      { label: "VFA Premier League", href: "/competitions/vpl" },
      { label: "Blaze vs TBD" },
    ]);
  });
  it("goes through the season archive for an archived match (MA3)", () => {
    expect(matchCrumbs(match, null)).toEqual([
      { label: "Seasons", href: "/seasons" },
      { label: "Season 08", href: "/seasons/season-08" },
      { label: "Results", href: "/seasons/season-08/results" },
      { label: "VFA Premier League", href: "/seasons/season-08/competitions/vpl" },
      { label: "Blaze vs TBD" },
    ]);
    expect(matchCrumbs(match, "season-09")[2]).toEqual({
      label: "Results",
      href: "/seasons/season-08/results",
    });
  });
});

describe("seasonCrumbs", () => {
  const season = { slug: "season-08", name: "Season 08" };
  const comps = [{ slug: "vpl", name: "VFA Premier League" }];
  it("ends on the season for its overview", () => {
    expect(seasonCrumbs(season, [], comps)).toEqual([
      { label: "Seasons", href: "/seasons" },
      { label: "Season 08" },
    ]);
  });
  it("names a subpage", () => {
    expect(seasonCrumbs(season, ["standings"], comps)).toEqual([
      { label: "Seasons", href: "/seasons" },
      { label: "Season 08", href: "/seasons/season-08" },
      { label: "Standings" },
    ]);
  });
  it("names a competition inside the season", () => {
    expect(seasonCrumbs(season, ["competitions", "vpl"], comps)).toEqual([
      { label: "Seasons", href: "/seasons" },
      { label: "Season 08", href: "/seasons/season-08" },
      { label: "Competitions", href: "/seasons/season-08/competitions" },
      { label: "VFA Premier League" },
    ]);
  });
  it("ignores an unknown segment rather than guessing", () => {
    expect(seasonCrumbs(season, ["odd"], comps)).toEqual([
      { label: "Seasons", href: "/seasons" },
      { label: "Season 08" },
    ]);
  });
});
