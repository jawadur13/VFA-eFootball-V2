import { describe, expect, it } from "vitest";
import { BRACKETS, bracketHref } from "@/features/bracket/record";
import { DRAWS } from "@/features/draw/record";
import {
  MORE_LINKS,
  SITE_GROUPS,
  VCC_BRACKET,
  VCL_DRAW,
  activeClubs,
  archivePin,
  AUCTION_UNKNOWN,
  auctionEntry,
  auctionStrip,
  condensedMoreActive,
  showAuctionEntry,
  type AuctionState,
  isActiveHref,
  matchCrumbs,
  seasonCrumbs,
} from "./nav-model";

const known = (status: AuctionState["status"]): AuctionState => ({ known: true, status });

describe("auctionStrip", () => {
  it("holds its place with a neutral label until the status is known (promo on)", () => {
    expect(auctionStrip(AUCTION_UNKNOWN, true)).toEqual({ label: "S09 Auction", tone: "neutral" });
    expect(auctionStrip(AUCTION_UNKNOWN, false)).toBeNull();
  });
  it("says starting soon while the auction is in setup", () => {
    expect(auctionStrip(known("setup"), true)).toEqual({ label: "S09 Auction · Starting soon", tone: "soon" });
    expect(auctionStrip(known("setup"), false)).toEqual({ label: "S09 Auction · Starting soon", tone: "soon" });
  });
  it("names the start while it is ahead", () => {
    expect(auctionStrip(known("setup"), true, "Sun 22 Nov, 9 PM")).toEqual({
      label: "S09 Auction · Sun 22 Nov, 9 PM",
      tone: "soon",
    });
    expect(auctionStrip(known("live"), true, "Sun 22 Nov, 9 PM")).toEqual({ label: "Auction LIVE", tone: "live" });
  });
  it("says LIVE while live or paused", () => {
    expect(auctionStrip(known("live"), true)).toEqual({ label: "Auction LIVE", tone: "live" });
    expect(auctionStrip(known("paused"), false)).toEqual({ label: "Auction LIVE", tone: "live" });
  });
  it("collapses once known to be finished or none", () => {
    expect(auctionStrip(known("finished"), true)).toBeNull();
    expect(auctionStrip(known(null), true)).toBeNull();
  });
});

describe("showAuctionEntry", () => {
  it("is on with the promotion, whatever the status", () => {
    expect(showAuctionEntry(AUCTION_UNKNOWN, true)).toBe(true);
    expect(showAuctionEntry(known(null), true)).toBe(true);
  });
  it("without the promotion, only for an open auction", () => {
    expect(showAuctionEntry(AUCTION_UNKNOWN, false)).toBe(false);
    expect(showAuctionEntry(known(null), false)).toBe(false);
    expect(showAuctionEntry(known("finished"), false)).toBe(false);
    expect(showAuctionEntry(known("setup"), false)).toBe(true);
    expect(showAuctionEntry(known("paused"), false)).toBe(true);
  });
});

describe("auctionEntry", () => {
  it("links to the live auction with a status while one exists, plus rules under the promotion", () => {
    expect(auctionEntry(known("setup"), true)).toEqual({ href: "/auction", status: "Starting soon", live: false, rules: true });
    expect(auctionEntry(known("live"), true)).toEqual({ href: "/auction", status: "LIVE", live: true, rules: true });
    expect(auctionEntry(known("paused"), false)).toEqual({ href: "/auction", status: "Paused", live: true, rules: false });
    expect(auctionEntry(known("finished"), true)).toEqual({ href: "/auction", status: "Finished", live: false, rules: true });
  });
  it("has no status label until it is known", () => {
    expect(auctionEntry(AUCTION_UNKNOWN, true)).toEqual({ href: "/auction", status: "", live: false, rules: true });
  });
  it("is the rules page itself when there is no auction", () => {
    expect(auctionEntry(known(null), true)).toEqual({ href: "/auction-rule", status: "Rules", live: false, rules: false });
  });
});

describe("condensedMoreActive", () => {
  it("is active for pages only More reaches at md–lg", () => {
    expect(condensedMoreActive("/teams/blaze")).toBe(true);
    expect(condensedMoreActive("/news")).toBe(true);
    expect(condensedMoreActive("/competitions/vpl")).toBe(true);
    expect(condensedMoreActive("/auction")).toBe(true);
    expect(condensedMoreActive("/auction-rule")).toBe(true);
  });
  it("is not active where Matchday, Matches or Tables already are", () => {
    expect(condensedMoreActive("/matchday")).toBe(false);
    expect(condensedMoreActive("/results")).toBe(false);
    expect(condensedMoreActive("/standings")).toBe(false);
    expect(condensedMoreActive("/")).toBe(false);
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

describe("VCL_DRAW", () => {
  it("is in the More menu and the phone menu, and points at a recorded draw", () => {
    expect(MORE_LINKS).toContain(VCL_DRAW);
    expect(SITE_GROUPS.flatMap((g) => g.links)).toContain(VCL_DRAW);
    expect(DRAWS.map((d) => `/competitions/${d.competition.slug}/draw`)).toContain(VCL_DRAW.href);
  });
});

describe("VCC_BRACKET", () => {
  it("is in the More menu and the phone menu, and points at a recorded bracket", () => {
    expect(MORE_LINKS).toContain(VCC_BRACKET);
    expect(SITE_GROUPS.flatMap((g) => g.links)).toContain(VCC_BRACKET);
    expect(BRACKETS.map((b) => bracketHref(b.competition.slug))).toContain(VCC_BRACKET.href);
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
      { label: "Blaze v TBD" },
    ]);
  });
  it("goes through the season archive for an archived match (MA3)", () => {
    expect(matchCrumbs(match, null)).toEqual([
      { label: "Seasons", href: "/seasons" },
      { label: "Season 08", href: "/seasons/season-08" },
      { label: "Results", href: "/seasons/season-08/results" },
      { label: "VFA Premier League", href: "/seasons/season-08/competitions/vpl" },
      { label: "Blaze v TBD" },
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
