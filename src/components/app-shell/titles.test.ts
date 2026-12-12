import { describe, expect, it } from "vitest";
import { activeTab, appTabs, parentPath, titleForPath } from "./titles";
import { DASHBOARD_AUCTION, DASHBOARD_SECTIONS, dashboardTitle } from "@/app/dashboard/sections";

describe("titleForPath and the dashboard's own list", () => {
  it.each([...DASHBOARD_SECTIONS, DASHBOARD_AUCTION].map((s) => [s.href, s.title]))(
    "%s → %s",
    (href, title) => {
      expect(titleForPath(href)).toBe(title);
    },
  );
});

describe("titleForPath", () => {
  it.each([
    ["/", "VFA"],
    ["/results", "Matches"],
    ["/standings", "Tables"],
    ["/teams", "Clubs"],
    ["/teams/blaze-dominion-fc", "Club"],
    ["/players/123", "Player"],
    ["/matches/abc", "Match"],
    ["/news/some-story", "News"],
    ["/more", "More"],
    ["/auction", "Auction"],
    ["/seasons/season-08", "Season"],
    ["/seasons", "Seasons"],
    ["/fixtures", "Fixtures"],
    ["/matchday", "Matchday"],
    ["/stats", "Stats"],
    ["/managers/9", "Manager"],
    ["/competitions/vpl-s08", "Competition"],
    ["/auction-rule", "Auction rules"],
    ["/photo-credits", "Photo credits"],
    ["/seasons/season-08/standings", "Standings"],
    ["/seasons/season-08/competitions/vpl", "Competition"],
  ])("%s → %s", (path, title) => {
    expect(titleForPath(path)).toBe(title);
  });

  it("ignores a trailing slash", () => {
    expect(titleForPath("/teams/")).toBe("Clubs");
  });

  it("falls back to VFA for an unknown path", () => {
    expect(titleForPath("/nowhere/at/all")).toBe("VFA");
  });

  it.each([
    ["/dashboard", "Overview"],
    ["/dashboard/", "Overview"],
    ["/dashboard/team", "Branding"],
    ["/dashboard/squad", "Squad"],
    ["/dashboard/profile", "Profile"],
    ["/dashboard/auction", "Auction"],
    ["/dashboard/auction/x", "Auction"],
    ["/dashboard/unknown", "My club"],
  ])("dashboard %s → %s, as the dashboard names it", (path, title) => {
    expect(titleForPath(path)).toBe(title);
    expect(titleForPath(path)).toBe(dashboardTitle(path));
  });
});

describe("parentPath", () => {
  it.each(["/", "/results", "/standings", "/teams", "/more", "/auction"])(
    "%s is a top-level tab: no parent",
    (path) => {
      expect(parentPath(path)).toBeNull();
    },
  );

  it.each([
    ["/teams/blaze-dominion-fc", "/teams"],
    ["/players/1", "/players"],
    ["/managers/1", "/managers"],
    ["/news/x", "/news"],
    ["/competitions/x", "/competitions"],
    ["/matches/abc", "/results"],
    ["/fixtures", "/results"],
    ["/schedule", "/results"],
    ["/matchday", "/results"],
    ["/stats", "/standings"],
    ["/records", "/standings"],
    ["/players", "/teams"],
    ["/managers", "/teams"],
    ["/rules", "/more"],
    ["/seasons", "/more"],
    ["/news", "/more"],
    ["/search", "/more"],
    ["/auction-rule", "/more"],
    ["/seasons/season-08", "/seasons"],
    ["/seasons/season-08/standings", "/seasons/season-08"],
    ["/seasons/season-08/competitions/vpl", "/seasons/season-08/competitions"],
    ["/teams/x/", "/teams"],
  ])("%s → %s", (path, parent) => {
    expect(parentPath(path)).toBe(parent);
  });
});

describe("activeTab", () => {
  it.each([
    ["/", "home"],
    ["/results", "matches"],
    ["/fixtures", "matches"],
    ["/schedule", "matches"],
    ["/matchday", "matches"],
    ["/matches/abc", "matches"],
    ["/standings", "tables"],
    ["/stats", "tables"],
    ["/records", "tables"],
    ["/teams", "clubs"],
    ["/teams/x", "clubs"],
    ["/players/1", "clubs"],
    ["/managers", "clubs"],
    ["/more", "more"],
    ["/rules", "more"],
    ["/seasons/season-08", "more"],
    ["/auction", "more"],
  ] as const)("no auction: %s → %s", (path, tab) => {
    expect(activeTab(path, false)).toBe(tab);
  });

  it("matches by segment, not by string prefix", () => {
    expect(activeTab("/resultsx", false)).toBe("more");
    expect(activeTab("/teamsheet", false)).toBe("more");
  });

  it.each([
    ["/auction", "auction"],
    ["/auction-rule", "auction"],
    // Clubs has given up its tab, so its pages live under More.
    ["/teams", "more"],
    ["/players/1", "more"],
    ["/results", "matches"],
    ["/", "home"],
  ] as const)("auction open: %s → %s", (path, tab) => {
    expect(activeTab(path, true)).toBe(tab);
  });
});

describe("appTabs", () => {
  it("is Home, Matches, Tables, Clubs, More without an auction", () => {
    expect(appTabs(false).map((t) => t.id)).toEqual(["home", "matches", "tables", "clubs", "more"]);
  });

  it("swaps Clubs for Auction while one is open", () => {
    const tabs = appTabs(true);
    expect(tabs.map((t) => t.id)).toEqual(["home", "matches", "tables", "auction", "more"]);
    expect(tabs[3].href).toBe("/auction");
  });
});
