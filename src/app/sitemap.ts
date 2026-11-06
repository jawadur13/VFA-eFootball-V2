import type { MetadataRoute } from "next";
import { publicClient } from "@/server/db";
import { getCurrentSeason, listSeasons } from "@/server/public/seasons";
import { fetchAll } from "@/server/public/paged";
import { SITE_URL } from "@/lib/site-url";

/**
 * Only public, indexable URLs. The live season sits on the short canonical paths
 * and archived seasons live under /seasons/<slug> (D15), so both are listed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = publicClient();
  const now = new Date();

  const [season, seasons, teams, news] = await Promise.all([
    getCurrentSeason(),
    listSeasons(),
    supabase.from("teams").select("slug"),
    supabase.from("news").select("slug, published_at").eq("status", "published"),
  ]);

  // Player and manager profiles are real destinations — a search for a player's
  // name should find one (P6.5). Retired people keep their page (D30/D44), so
  // they stay listed.
  const [players, managers] = await Promise.all([
    fetchAll((from, to) =>
      supabase.from("players").select("id").order("id").range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from("managers").select("id").order("id").range(from, to),
    ),
  ]);

  /*
    Played matches only. A fixture's page exists and says "scheduled", which
    is true but not worth a search engine's time — and the page changes the
    moment the result goes in, so listing it early only invites a crawl of
    something that is about to be replaced.
  */
  const matches = season
    ? await supabase
        .from("matches")
        .select("id, competitions!inner(season_id)")
        .eq("competitions.season_id", season.id)
        .eq("status", "played")
    : { data: [] };

  const competitions = season
    ? await supabase.from("competitions").select("slug").eq("season_id", season.id)
    : { data: [] };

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
    { path: "seasons", changeFrequency: "yearly", priority: 0.5 },
    { path: "honours", changeFrequency: "yearly", priority: 0.5 },
    { path: "rules", changeFrequency: "monthly", priority: 0.4 },
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((s) => ({
    url: `${SITE_URL}/${s.path}`,
    lastModified: now,
    changeFrequency: s.changeFrequency,
    priority: s.priority,
  }));

  for (const competition of competitions.data ?? []) {
    entries.push({
      url: `${SITE_URL}/competitions/${competition.slug}`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    });
  }

  // Archived seasons are self-canonical, so every section of one is indexable.
  for (const archived of seasons) {
    if (archived.status === "upcoming") continue;
    for (const section of ["", "/competitions", "/standings", "/results", "/stats"]) {
      entries.push({
        url: `${SITE_URL}/seasons/${archived.slug}${section}`,
        lastModified: archived.ended_on ? new Date(archived.ended_on) : now,
        changeFrequency: archived.status === "completed" ? "yearly" : "weekly",
        priority: section === "" ? 0.5 : 0.4,
      });
    }
  }

  for (const team of teams.data ?? []) {
    entries.push({
      url: `${SITE_URL}/teams/${team.slug}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.6,
    });
  }

  for (const player of players) {
    entries.push({
      url: `${SITE_URL}/players/${player.id}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.4,
    });
  }

  for (const manager of managers) {
    entries.push({
      url: `${SITE_URL}/managers/${manager.id}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    });
  }

  for (const match of matches.data ?? []) {
    entries.push({
      url: `${SITE_URL}/matches/${match.id}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    });
  }

  for (const article of news.data ?? []) {
    entries.push({
      url: `${SITE_URL}/news/${article.slug}`,
      lastModified: article.published_at ? new Date(article.published_at) : now,
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }

  return entries;
}
