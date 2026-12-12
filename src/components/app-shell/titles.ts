/**
 * Where a path sits in the app shell (spec §4.3): its screen title, the screen
 * the back button falls back to, and which bottom tab it belongs to.
 *
 * Pure, so the app bar, the tab bar and the screen transitions (Task 3D) all
 * read the same answer.
 */

export type TabId = "home" | "matches" | "tables" | "clubs" | "auction" | "more";

export type AppTab = { id: TabId; href: string; label: string };

/** The path's segments, without empty ones (so a trailing slash is ignored). */
function segments(pathname: string): string[] {
  return pathname.split("/").filter(Boolean);
}

/** The top-level section each tab owns, besides its own page. */
const SECTIONS: Record<Exclude<TabId, "home" | "more">, string[]> = {
  matches: ["results", "fixtures", "schedule", "matchday", "matches", "friendlies"],
  tables: ["standings", "stats", "records"],
  clubs: ["teams", "players", "managers"],
  auction: ["auction", "auction-rule"],
};

const TAB_ROOT: Record<TabId, string> = {
  home: "/",
  matches: "/results",
  tables: "/standings",
  clubs: "/teams",
  auction: "/auction",
  more: "/more",
};

/** The five bottom tabs. Auction takes Clubs' place while an auction is open. */
export function appTabs(auctionOpen: boolean): AppTab[] {
  return [
    { id: "home", href: TAB_ROOT.home, label: "Home" },
    { id: "matches", href: TAB_ROOT.matches, label: "Matches" },
    { id: "tables", href: TAB_ROOT.tables, label: "Tables" },
    auctionOpen
      ? { id: "auction", href: TAB_ROOT.auction, label: "Auction" }
      : { id: "clubs", href: TAB_ROOT.clubs, label: "Clubs" },
    { id: "more", href: TAB_ROOT.more, label: "More" },
  ];
}

/**
 * The tab a path belongs to, by its first segment. Anything without a tab of
 * its own (rules, seasons, news, …) is reached from More, so More is active.
 * While an auction is open Clubs has no tab, so its pages fall under More too.
 */
export function activeTab(pathname: string, auctionOpen: boolean): TabId {
  const first = segments(pathname)[0];
  if (first === undefined) return "home";
  if (SECTIONS.matches.includes(first)) return "matches";
  if (SECTIONS.tables.includes(first)) return "tables";
  if (SECTIONS.clubs.includes(first)) return auctionOpen ? "more" : "clubs";
  if (SECTIONS.auction.includes(first)) return auctionOpen ? "auction" : "more";
  return "more";
}

/** Pages that are a tab's own screen: no back button. */
const TOP_LEVEL = new Set(Object.values(TAB_ROOT));

/** Detail pages whose list lives somewhere other than the path's own parent. */
const DETAIL_PARENT: Record<string, string> = {
  // There is no /matches index: a match belongs to the results.
  matches: "/results",
};

/**
 * Where the back button goes when there is no in-app page to go back to (the
 * screen was opened from a link or a home-screen shortcut).
 *
 * A detail page goes up one segment. A section page goes to its tab's screen,
 * or to More for the pages listed there. A tab's own screen has no parent.
 */
export function parentPath(pathname: string): string | null {
  const parts = segments(pathname);
  const path = `/${parts.join("/")}`;
  if (TOP_LEVEL.has(path)) return null;

  if (parts.length === 1) {
    const tab = activeTab(path, false);
    return tab === "home" ? null : TAB_ROOT[tab];
  }
  if (parts.length === 2 && DETAIL_PARENT[parts[0]]) return DETAIL_PARENT[parts[0]];
  return `/${parts.slice(0, -1).join("/")}`;
}

const SECTION_TITLE: Record<string, string> = {
  results: "Matches",
  standings: "Tables",
  teams: "Clubs",
  more: "More",
  auction: "Auction",
  "auction-rule": "Auction rules",
  "transfer-window": "Transfer window",
  friendlies: "Friendlies",
  fixtures: "Fixtures",
  schedule: "Schedule",
  matchday: "Matchday",
  stats: "Stats",
  records: "Records",
  players: "Players",
  "photo-credits": "Photo credits",
  managers: "Managers",
  competitions: "Competitions",
  seasons: "Seasons",
  honours: "Honours",
  news: "News",
  rules: "Rules",
  search: "Search",
  dashboard: "My club",
};

/**
 * The manager dashboard's pages (/dashboard/<page>), named as the dashboard
 * names them (src/app/dashboard/sections.ts; a test keeps the two in step).
 * The page also sets its title with <ScreenTitle>, but only after hydration —
 * this is what the bar says until then, so it never flashes "VFA".
 */
const DASHBOARD_PAGE_TITLE: Record<string, string> = {
  "": "Overview",
  team: "Branding",
  squad: "Squad",
  profile: "Profile",
  auction: "Auction",
};

/** What one item of a section is called, for its detail page. */
const DETAIL_TITLE: Record<string, string> = {
  teams: "Club",
  players: "Player",
  managers: "Manager",
  matches: "Match",
  news: "News",
  competitions: "Competition",
  seasons: "Season",
};

/** Sub-pages of an archived season (/seasons/<slug>/<view>). */
const SEASON_VIEW_TITLE: Record<string, string> = {
  results: "Results",
  standings: "Standings",
  stats: "Stats",
  competitions: "Competitions",
};

/**
 * The screen title the app bar shows when the page has not named itself with
 * `<ScreenTitle>`.
 */
export function titleForPath(pathname: string): string {
  const parts = segments(pathname);
  if (parts.length === 0) return "VFA";
  const [first, second, third, fourth] = parts;

  if (first === "dashboard") {
    return DASHBOARD_PAGE_TITLE[second ?? ""] ?? SECTION_TITLE.dashboard;
  }
  if (parts.length === 1) return SECTION_TITLE[first] ?? "VFA";
  if (parts.length === 2) return DETAIL_TITLE[first] ?? "VFA";

  if (first === "seasons") {
    if (third === "competitions" && fourth) return "Competition";
    if (parts.length === 3) return SEASON_VIEW_TITLE[third] ?? "Season";
  }
  return "VFA";
}
