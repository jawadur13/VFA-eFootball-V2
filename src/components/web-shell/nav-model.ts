/**
 * The website shell's navigation model (spec §4.2): what the header, the phone
 * menu, the live strip, the breadcrumbs and the footer show. Pure data and
 * functions, so the decisions are tested here and the components only render.
 */
import type { OpenAuctionStatus } from "@/features/auction-live/client/use-open-auction";

export type NavLink = { href: string; label: string; hint?: string };
export type NavGroup = { heading: string; links: NavLink[] };
export type Crumb = { label: string; href?: string };

/** The season the open auction is for. Changes with the next auction. */
export const AUCTION_SEASON = "S09";

export const MATCHDAY: NavLink = { href: "/matchday", label: "Matchday", hint: "This Gameweek, live" };
export const NEWS: NavLink = { href: "/news", label: "News" };

/** The Matches mega menu. */
export const MATCHES_LINKS: NavLink[] = [
  MATCHDAY,
  { href: "/fixtures", label: "Fixtures", hint: "What is still to play" },
  { href: "/results", label: "Results", hint: "What has been played" },
  { href: "/schedule", label: "Schedule", hint: "The whole calendar, by Gameweek" },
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
      { href: "/rules", label: "Rules & regulations" },
      { href: "/seasons", label: "Season archive" },
    ],
  },
];

export function isActiveHref(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The slim bar under the header, or nothing when no auction is happening. */
export function auctionStrip(
  status: OpenAuctionStatus | null,
): { label: string; live: boolean } | null {
  if (status === "setup") return { label: `${AUCTION_SEASON} Auction · Starting soon`, live: false };
  if (status === "live" || status === "paused") return { label: "Auction LIVE", live: true };
  return null;
}

/** The one auction entry in the menus: where it goes and its status label. */
export function auctionEntry(status: OpenAuctionStatus | null): {
  href: string;
  status: string;
  live: boolean;
} {
  switch (status) {
    case "setup":
      return { href: "/auction", status: "Starting soon", live: false };
    case "live":
      return { href: "/auction", status: "LIVE", live: true };
    case "paused":
      return { href: "/auction", status: "Paused", live: true };
    case "finished":
      return { href: "/auction", status: "Finished", live: false };
    default:
      return { href: "/auction-rule", status: "Rules", live: false };
  }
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
  },
  currentSeasonSlug: string | null,
): Crumb[] {
  const title: Crumb = { label: `${match.homeName ?? "TBD"} vs ${match.awayName ?? "TBD"}` };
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
