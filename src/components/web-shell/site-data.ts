import "server-only";

import { fallbackSeasonSlug } from "@/lib/competition-route";
import { getCurrentSeason, listSeasons } from "@/server/public/seasons";
import { listCompetitions } from "@/server/public/competitions";
import { listTeams } from "@/server/public/teams";
import type { Database } from "@/lib/database.types";
import { activeClubs, archivePin } from "./nav-model";

type Code = Database["public"]["Enums"]["competition_code"];

export type SiteCompetition = { code: Code; name: string; slug: string };
export type SiteClub = { name: string; slug: string; logoUrl: string | null };

/**
 * The four competitions for the header and footer: the live season's, or off-
 * season the latest played season's. `/competitions/<slug>` redirects to the
 * archive off-season, so the same link works either way.
 *
 * Only existing cached reads (no new query): seasons and competitions are
 * already read by the footer on every page.
 */
export async function getSiteCompetitions(): Promise<SiteCompetition[]> {
  const [season, seasons] = await Promise.all([getCurrentSeason(), listSeasons()]);
  const slug = season?.slug ?? fallbackSeasonSlug(seasons);
  const seasonId = season?.id ?? seasons.find((s) => s.slug === slug)?.id;
  if (!seasonId) return [];
  return (await listCompetitions(seasonId)).map((c) => ({
    code: c.code,
    name: c.name,
    slug: c.slug,
  }));
}

/** Everything the website header needs from the server. */
export async function getHeaderData(): Promise<{
  clubs: SiteClub[];
  competitions: SiteCompetition[];
  archive: { href: string; label: string } | null;
}> {
  const [teams, seasons, competitions] = await Promise.all([
    listTeams(),
    listSeasons(),
    getSiteCompetitions(),
  ]);
  return {
    // The same read the Clubs page uses; retired clubs stay off the menu.
    clubs: activeClubs(teams).map((t) => ({ name: t.name, slug: t.slug, logoUrl: t.logoUrl })),
    competitions,
    archive: archivePin(seasons),
  };
}
