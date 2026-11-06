import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";
import { publicClient } from "@/server/db";
import { must } from "@/server/public/must";
import { fetchAll } from "@/server/public/paged";

export type SitemapData = {
  teams: { slug: string }[];
  news: { slug: string; published_at: string | null }[];
  players: { id: string }[];
  managers: { id: string }[];
  /** Every played match, live season and archive alike: a match page does not move. */
  playedMatches: { id: string }[];
  /** Competition slugs of the live season, for the short canonical paths. */
  liveCompetitionSlugs: string[];
};

/**
 * Everything the sitemap lists, read once and cached. The sitemap used to hit
 * the database on every crawl and stop at PostgREST's silent 1000-row cap.
 * Anything that throws here is not cached, so a failed read can never become
 * an empty sitemap.
 */
export async function getSitemapData(liveSeasonId: string | null): Promise<SitemapData> {
  "use cache";
  cacheLife("hours");
  cacheTag(
    TAG.matches,
    TAG.teams,
    TAG.players,
    TAG.managers,
    TAG.news,
    TAG.seasons,
    TAG.competitions,
  );
  const supabase = publicClient();

  const [teams, news, players, managers, playedMatches, competitions] = await Promise.all([
    fetchAll((from, to) =>
      supabase.from("teams").select("slug").order("slug").range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("news")
        .select("slug, published_at")
        .eq("status", "published")
        .order("slug")
        .range(from, to),
    ),
    fetchAll((from, to) => supabase.from("players").select("id").order("id").range(from, to)),
    fetchAll((from, to) => supabase.from("managers").select("id").order("id").range(from, to)),
    fetchAll((from, to) =>
      supabase
        .from("matches")
        .select("id")
        .eq("status", "played")
        .order("id")
        .range(from, to),
    ),
    liveSeasonId
      ? supabase
          .from("competitions")
          .select("slug")
          .eq("season_id", liveSeasonId)
          .order("slug")
          .then((res) => must(res))
      : Promise.resolve([] as { slug: string }[]),
  ]);

  return {
    teams,
    news,
    players,
    managers,
    playedMatches,
    liveCompetitionSlugs: competitions.map((c) => c.slug),
  };
}
