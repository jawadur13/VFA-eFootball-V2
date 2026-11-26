import { seasonLabel } from "./labels";

/**
 * What a top-level season page shows when no season is running (spec E1):
 * its name, and the archive page that holds the finished season's version of
 * it. Pure, so the seven pages share one mapping and a test pins it.
 */
export const OFF_SEASON_ROUTES = [
  "matchday",
  "fixtures",
  "results",
  "schedule",
  "standings",
  "stats",
  "competitions",
] as const;

export type OffSeasonRoute = (typeof OFF_SEASON_ROUTES)[number];

const TITLE: Record<OffSeasonRoute, string> = {
  matchday: "Matchday",
  fixtures: "Fixtures",
  results: "Results",
  schedule: "Schedule",
  standings: "Standings",
  stats: "Stats",
  competitions: "Competitions",
};

/** Routes that have their own archive page; the rest land on the season overview. */
const ARCHIVE_VIEW: Partial<Record<OffSeasonRoute, string>> = {
  standings: "standings",
  results: "results",
  stats: "stats",
  competitions: "competitions",
};

/** The page's title, and where its archive lives (`/seasons` when none has finished). */
export function offSeasonRoute(
  route: OffSeasonRoute,
  latestSlug: string | null,
): { title: string; archiveHref: string } {
  const title = TITLE[route];
  if (!latestSlug) return { title, archiveHref: "/seasons" };
  const view = ARCHIVE_VIEW[route];
  return {
    title,
    archiveHref: view ? `/seasons/${latestSlug}/${view}` : `/seasons/${latestSlug}`,
  };
}

/** "S09" → 9. */
export function auctionSeasonNumber(label: string): number | null {
  const match = /(\d+)/.exec(label);
  return match ? Number(match[1]) : null;
}

/** "Season 08 has finished · Season 09 starts after the transfer window". */
export function offSeasonBody(finished: number | null, next: number | null): string {
  const start = `${next === null ? "The next season" : seasonLabel(next)} starts after the transfer window`;
  return finished === null ? start : `${seasonLabel(finished)} has finished · ${start}`;
}
