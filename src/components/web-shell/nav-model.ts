/**
 * The website shell's navigation model (spec §4.2): what the header, the phone
 * menu, the live strip, the breadcrumbs and the footer show. Pure data and
 * functions, so the decisions are tested here and the components only render.
 */
import type { OpenAuctionStatus } from "@/features/auction-live/client/use-open-auction";
import { sideLabel, type SidedSources } from "@/lib/slot-source";
import { AUCTION_HREF, AUCTION_LIVE_HREF, AUCTION_SEASON } from "@/features/auction/promo";

export type NavLink = { href: string; label: string; hint?: string };
export type NavGroup = { heading: string; links: NavLink[] };
export type Crumb = { label: string; href?: string };

export const MATCHDAY: NavLink = { href: "/matchday", label: "Matchday", hint: "This Gameweek, live" };
export const NEWS: NavLink = { href: "/news", label: "News" };
/** Season 09's pre-season transfer window: its rules (kept by hand, not in the app). */
export const TRANSFER_WINDOW: NavLink = { href: "/transfer-window", label: "Transfer window", hint: "Season 09 pre-season rules" };
/** Season 09's VCL draw, replayed (src/features/draw). */
export const VCL_DRAW: NavLink = {
  href: "/competitions/vfa-champions-league/draw",
  label: "VCL draw",
  hint: "Season 09 Champions League draw",
};
/** How Season 09's Crown Cup bracket was made (src/features/bracket). */
export const VCC_BRACKET: NavLink = {
  href: "/competitions/vfa-crown-cup/bracket",
  label: "VCC bracket",
  hint: "How the Crown Cup line-up was made",
};

/** The Matches mega menu. */
export const MATCHES_LINKS: NavLink[] = [
  MATCHDAY,
  { href: "/fixtures", label: "Fixtures", hint: "What is still to play" },
  { href: "/results", label: "Results", hint: "What has been played" },
  { href: "/schedule", label: "Schedule", hint: "The whole calendar, by Gameweek" },
  { href: "/friendlies", label: "Friendlies", hint: "Friendly matches between clubs" },
];

/** The Tables mega menu. */
export const TABLES_LINKS: NavLink[] = [
  { href: "/standings", label: "Standings", hint: "League and group tables" },
  { href: "/stats", label: "Statistics", hint: "Scorers, assists, involvement" },
  { href: "/records", label: "Records", hint: "Every season, counted at once" },
  { href: "/honours", label: "Honours", hint: "Champions and award winners" },
];

/** The Clubs mega menu, beside the grid of crests. */
export const CLUBS_LINKS: NavLink[] = [
  { href: "/teams", label: "All clubs", hint: "Every club in the association" },
  { href: "/players", label: "Players", hint: "Every player, by club and position" },
  { href: "/managers", label: "Managers", hint: "Who runs each club" },
];

/** What is left for "More" at lg and up (the auction entry is added to it). */
export const MORE_LINKS: NavLink[] = [
  VCL_DRAW,
  VCC_BRACKET,
  TRANSFER_WINDOW,
  { href: "/competitions", label: "Competitions", hint: "The four VFA competitions" },
  { href: "/rules", label: "Rules", hint: "How competitions are run" },
  { href: "/seasons", label: "Season archive", hint: "Every season so far" },
];

/**
 * The whole site in three groups: the footer's columns and the phone menu's
 * sections. Every public page is in exactly one of them.
 */
export const SITE_GROUPS: NavGroup[] = [
  { heading: "Matches", links: MATCHES_LINKS },
  {
    heading: "Tables",
    links: [...TABLES_LINKS, { href: "/competitions", label: "Competitions" }],
  },
  {
    heading: "The league",
    links: [
      { href: "/teams", label: "Clubs" },
      { href: "/players", label: "Players" },
      { href: "/managers", label: "Managers" },
      NEWS,
      VCL_DRAW,
      VCC_BRACKET,
      TRANSFER_WINDOW,
      { href: "/rules", label: "Rules & regulations" },
      { href: "/seasons", label: "Season archive" },
    ],
  },
];

export function isActiveHref(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * What the website knows about the auction: nothing yet (server render and
 * first client render), or the status from `useOpenAuction()` (null = none).
 */
export type AuctionState = { known: boolean; status: OpenAuctionStatus | null };

export const AUCTION_UNKNOWN: AuctionState = { known: false, status: null };

export type StripTone = "neutral" | "soon" | "live";

/**
 * The slim bar under the header, or nothing.
 *
 * While the promotion is on, the bar is there from the first paint with a
 * neutral label, so it never pushes the page down when the status arrives; it
 * only collapses once the status is known to be finished or none. With the
 * promotion off, it appears only for an auction that is actually open.
 */
export function auctionStrip(
  state: AuctionState,
  promo: boolean,
  /** The start, in words ("Sun 22 Nov, 9 PM"), while it is still ahead. */
  when?: string,
): { label: string; tone: StripTone } | null {
  if (!state.known) return promo ? { label: `${AUCTION_SEASON} Auction`, tone: "neutral" } : null;
  if (state.status === "setup") return { label: `${AUCTION_SEASON} Auction · ${when ?? "Starting soon"}`, tone: "soon" };
  if (state.status === "live" || state.status === "paused") return { label: "Auction LIVE", tone: "live" };
  return null;
}

/** Whether the menus carry the auction entry at all (the kill switch). */
export function showAuctionEntry(state: AuctionState, promo: boolean): boolean {
  return promo || (state.status !== null && state.status !== "finished");
}

/**
 * The one auction entry in the menus: where it goes and its status label
 * (empty until the status is known). `rules`: also offer the rules page beside
 * it, since the live auction page does not link there.
 */
export function auctionEntry(
  state: AuctionState,
  promo: boolean,
): { href: string; status: string; live: boolean; rules: boolean } {
  const live = (status: string, isLive = false) => ({
    href: AUCTION_LIVE_HREF,
    status,
    live: isLive,
    rules: promo,
  });
  if (!state.known) return live("");
  switch (state.status) {
    case "setup":
      return live("Starting soon");
    case "live":
      return live("LIVE", true);
    case "paused":
      return live("Paused", true);
    case "finished":
      return live("Finished");
    default:
      return { href: AUCTION_HREF, status: "Rules", live: false, rules: false };
  }
}

/**
 * The condensed (md–lg) "More" is the current section when the page is one of
 * its links that the visible top items (Matchday, Matches, Tables) do not
 * already mark, or the auction.
 */
export function condensedMoreActive(pathname: string): boolean {
  const covered = new Set([...MATCHES_LINKS, ...TABLES_LINKS].map((l) => l.href));
  const rest = SITE_GROUPS.flatMap((g) => g.links)
    .map((l) => l.href)
    .filter((href) => !covered.has(href));
  return [...rest, AUCTION_HREF, AUCTION_LIVE_HREF].some((href) => isActiveHref(pathname, href));
}

export function activeClubs<T extends { retired: boolean }>(clubs: T[]): T[] {
  return clubs.filter((club) => !club.retired);
}

type SeasonRow = { slug: string; name: string; status: string; number: number };

/**
 * Off-season (no active season), the phone menu pins the season that just
 * closed near the top — it is where everything worth reading now lives.
 */
export function archivePin(seasons: SeasonRow[]): { href: string; label: string } | null {
  if (seasons.some((season) => season.status === "active")) return null;
  const latest = seasons
    .filter((season) => season.status === "completed")
    .sort((a, b) => b.number - a.number)[0];
  return latest ? { href: `/seasons/${latest.slug}`, label: `${latest.name} archive` } : null;
}

/**
 * A match's trail. A match from a closed season goes through that season's
 * results, not `/results`, which only shows the live season (spec MA3).
 */
export function matchCrumbs(
  match: {
    seasonSlug: string | null;
    seasonName: string | null;
    competitionName: string;
    competitionSlug: string;
    homeName: string | null;
    awayName: string | null;
  } & SidedSources,
  currentSeasonSlug: string | null,
): Crumb[] {
  const title: Crumb = { label: `${sideLabel(match.homeName, match.homeFrom)} v ${sideLabel(match.awayName, match.awayFrom)}` };
  const archived = match.seasonSlug !== null && match.seasonSlug !== currentSeasonSlug;
  if (!archived) {
    return [
      { label: "Results", href: "/results" },
      { label: match.competitionName, href: `/competitions/${match.competitionSlug}` },
      title,
    ];
  }
  const base = `/seasons/${match.seasonSlug}`;
  return [
    { label: "Seasons", href: "/seasons" },
    { label: match.seasonName ?? "Season", href: base },
    { label: "Results", href: `${base}/results` },
    { label: match.competitionName, href: `${base}/competitions/${match.competitionSlug}` },
    title,
  ];
}

const SEASON_PAGES: Record<string, string> = {
  standings: "Standings",
  results: "Results",
  stats: "Statistics",
  competitions: "Competitions",
};

/**
 * A season page's trail, from the route segments below `/seasons/<slug>`.
 * An unknown segment ends the trail at the season instead of guessing a name.
 */
export function seasonCrumbs(
  season: { slug: string; name: string },
  segments: string[],
  competitions: { slug: string; name: string }[],
): Crumb[] {
  const base = `/seasons/${season.slug}`;
  const [page, child] = segments;
  const label = page ? SEASON_PAGES[page] : undefined;
  if (!label) return [{ label: "Seasons", href: "/seasons" }, { label: season.name }];

  const trail: Crumb[] = [
    { label: "Seasons", href: "/seasons" },
    { label: season.name, href: base },
  ];
  const competition =
    page === "competitions" && child ? competitions.find((c) => c.slug === child) : undefined;
  if (competition) {
    trail.push({ label, href: `${base}/${page}` }, { label: competition.name });
  } else {
    trail.push({ label });
  }
  return trail;
}
