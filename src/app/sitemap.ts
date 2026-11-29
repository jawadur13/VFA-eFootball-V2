import type { MetadataRoute } from "next";
import { getCurrentSeason, listSeasons } from "@/server/public/seasons";
import { getSitemapData } from "@/server/public/sitemap-data";
import { SITE_URL } from "@/lib/site-url";
import { AUCTION_PROMO } from "@/features/auction/promo"; // Season 09 auction — temporary

/**
 * Only public, indexable URLs.
 *
 * `lastModified` is only emitted where the database knows a real date (an
 * article's publication, a season's end). Stamping every URL with "now" tells
 * a crawler the whole site changed at every fetch, so it learns to ignore the
 * field; leaving it out is honest.
 * The live season sits on the short canonical paths
 * and archived seasons live under /seasons/<slug> (D15), so both are listed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [season, seasons] = await Promise.all([getCurrentSeason(), listSeasons()]);
  const { teams, news, players, managers, playedMatches, liveCompetitionSlugs } =
    await getSitemapData(season?.id ?? null);

  const staticPaths: {
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }[] = [
    { path: "", changeFrequency: "daily", priority: 1 },
    { path: "news", changeFrequency: "daily", priority: 0.8 },
    { path: "competitions", changeFrequency: "weekly", priority: 0.9 },
    { path: "fixtures", changeFrequency: "daily", priority: 0.8 },
    { path: "results", changeFrequency: "daily", priority: 0.8 },
    { path: "schedule", changeFrequency: "weekly", priority: 0.6 },
    { path: "standings", changeFrequency: "daily", priority: 0.8 },
    { path: "teams", changeFrequency: "weekly", priority: 0.7 },
    // The two directories. Their individual pages were already listed below,
    // and until now nothing on the site linked to them — a page a crawler can
    // only reach through the sitemap is a page nobody can reach.
    { path: "players", changeFrequency: "weekly", priority: 0.6 },
    { path: "managers", changeFrequency: "weekly", priority: 0.6 },
    { path: "stats", changeFrequency: "daily", priority: 0.7 },
    { path: "records", changeFrequency: "weekly", priority: 0.6 },
    { path: "matchday", changeFrequency: "daily", priority: 0.7 },
    { path: "seasons", changeFrequency: "yearly", priority: 0.5 },
    { path: "honours", changeFrequency: "yearly", priority: 0.5 },
    { path: "rules", changeFrequency: "monthly", priority: 0.4 },
    { path: "transfer-window", changeFrequency: "daily", priority: 0.7 },
    { path: "friendlies", changeFrequency: "daily", priority: 0.6 },
    { path: "auction/recap", changeFrequency: "monthly", priority: 0.5 },
    ...(AUCTION_PROMO
      ? [
          { path: "auction-rule", changeFrequency: "weekly" as const, priority: 0.7 },
          { path: "auction/guide", changeFrequency: "weekly" as const, priority: 0.7 },
        ]
      : []),
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((s) => ({
    url: `${SITE_URL}/${s.path}`,
    changeFrequency: s.changeFrequency,
    priority: s.priority,
  }));

  for (const slug of liveCompetitionSlugs) {
    entries.push({
      url: `${SITE_URL}/competitions/${slug}`,
      changeFrequency: "daily",
      priority: 0.8,
    });
  }

  /*
    Archived seasons are self-canonical, so every section of one is indexable.
    The live season is not listed here: its pages canonicalise to the short
    paths above, and listing both only splits the signal.
  */
  for (const archived of seasons) {
    if (archived.status !== "completed") continue;
    for (const section of ["", "/competitions", "/standings", "/results", "/stats"]) {
      entries.push({
        url: `${SITE_URL}/seasons/${archived.slug}${section}`,
        ...(archived.ended_on ? { lastModified: new Date(archived.ended_on) } : {}),
        changeFrequency: "yearly",
        priority: section === "" ? 0.5 : 0.4,
      });
    }
  }

  for (const team of teams) {
    entries.push({
      url: `${SITE_URL}/teams/${team.slug}`,
      changeFrequency: "weekly",
      priority: 0.6,
    });
  }

  for (const player of players) {
    entries.push({
      url: `${SITE_URL}/players/${player.id}`,
      changeFrequency: "weekly",
      priority: 0.4,
    });
  }

  for (const manager of managers) {
    entries.push({
      url: `${SITE_URL}/managers/${manager.id}`,
      changeFrequency: "monthly",
      priority: 0.4,
    });
  }

  for (const match of playedMatches) {
    entries.push({
      url: `${SITE_URL}/matches/${match.id}`,
      changeFrequency: "monthly",
      priority: 0.5,
    });
  }

  for (const article of news) {
    entries.push({
      url: `${SITE_URL}/news/${article.slug}`,
      ...(article.published_at ? { lastModified: new Date(article.published_at) } : {}),
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }

  return entries;
}
