import "server-only";

import { must } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";
import { publicClient } from "@/server/db";
import { formatDate } from "@/lib/labels";
import { matchesText } from "@/lib/filter";
import { cleanQuery, MIN_QUERY, rankMatches, type SuggestEntry } from "@/lib/site-search";

/**
 * One search across everything a visitor can reach.
 *
 * Every list on the site has its own search, and none of them help if you do
 * not already know which list the thing is in. "Karim" could be a player, a
 * manager, or a name in a headline; the point of this is not having to decide
 * before you type.
 *
 * The league is small (a few dozen clubs and managers, a few hundred players
 * and articles), so the searchable rows are read once into one cache entry and
 * matched here with the site's own rules (`lib/site-search.ts`): accents and
 * case never decide a match, so "aguero" finds "Agüero" — which a database
 * `ilike` cannot do. Each kind shows its best few, with the full count, and
 * links to its own list for the rest.
 */

export type SearchKind = "club" | "player" | "manager" | "article";

export type SearchHit = {
  kind: SearchKind;
  id: string;
  title: string;
  /** The line under the title — a club for a player, a date for an article. */
  detail: string | null;
  href: string;
  /** A crest or photo, where one exists. */
  image: string | null;
  /** The club behind a player or manager: shown as a crest beside the row. */
  club: { name: string; logoUrl: string | null } | null;
};

export type SearchResults = {
  /** The best of each kind, at most `PER_KIND`. */
  hits: SearchHit[];
  /** How many of each kind matched in all. */
  totals: Record<SearchKind, number>;
};

/** Six: two full rows of three, three of two, six of one — never a ragged grid. */
export const PER_KIND = 6;

const NO_TOTALS: Record<SearchKind, number> = { club: 0, player: 0, manager: 0, article: 0 };

/** Every row the search can find, as the four reads return them. */
async function searchable() {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.teams, TAG.players, TAG.managers, TAG.news);

  const supabase = publicClient();
  const [teamsRes, playersRes, managersRes, newsRes] = await Promise.all([
    supabase.from("teams").select("id, name, short_name, slug, logo_url, managers(name)").order("name"),
    supabase
      .from("players")
      .select("id, name, position, photo_url, teams(name, logo_url)")
      .eq("status", "active")
      .order("name"),
    supabase.from("managers").select("id, name, nickname, photo_url, teams(name, logo_url)").order("name"),
    supabase
      .from("news")
      .select("id, title, slug, excerpt, cover_url, published_at")
      .eq("status", "published")
      .order("published_at", { ascending: false }),
  ]);
  return {
    teams: must(teamsRes),
    players: must(playersRes),
    managers: must(managersRes),
    news: must(newsRes),
  };
}

export async function search(query: string): Promise<SearchResults> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.teams, TAG.players, TAG.managers, TAG.news);

  const q = cleanQuery(query);
  if (q.length < MIN_QUERY) return { hits: [], totals: NO_TOTALS };

  const rows = await searchable();
  const teams = rankMatches(rows.teams, (r) => [r.name, r.short_name, r.managers?.name], q);
  const players = rankMatches(rows.players, (r) => [r.name], q);
  const managers = rankMatches(rows.managers, (r) => [r.name, r.nickname], q);
  // News keeps its newest-first order: a headline's rank says little.
  const news = rows.news.filter((row) => matchesText([row.title, row.excerpt], q));

  const hits: SearchHit[] = [
    ...teams.slice(0, PER_KIND).map((row): SearchHit => ({
      kind: "club",
      id: row.id,
      title: row.name,
      detail: row.managers?.name ?? row.short_name,
      href: `/teams/${row.slug}`,
      image: row.logo_url,
      club: null,
    })),
    ...players.slice(0, PER_KIND).map((row): SearchHit => ({
      kind: "player",
      id: row.id,
      title: row.name,
      detail: [row.position, row.teams?.name].filter(Boolean).join(" · ") || null,
      href: `/players/${row.id}`,
      image: row.photo_url,
      club: row.teams ? { name: row.teams.name, logoUrl: row.teams.logo_url } : null,
    })),
    ...managers.slice(0, PER_KIND).map((row): SearchHit => ({
      kind: "manager",
      id: row.id,
      title: row.nickname ? `${row.name} “${row.nickname}”` : row.name,
      detail: row.teams?.name ?? "No club",
      href: `/managers/${row.id}`,
      image: row.photo_url,
      club: row.teams ? { name: row.teams.name, logoUrl: row.teams.logo_url } : null,
    })),
    ...news.slice(0, PER_KIND).map((row): SearchHit => ({
      kind: "article",
      id: row.id,
      title: row.title,
      detail: row.published_at ? formatDate(row.published_at) : null,
      href: `/news/${row.slug}`,
      image: row.cover_url,
      club: null,
    })),
  ];

  return {
    hits,
    totals: {
      club: teams.length,
      player: players.length,
      manager: managers.length,
      article: news.length,
    },
  };
}

/**
 * The names the /search box suggests while you type: clubs, players and
 * managers, each with where it goes and a line to tell two of a name apart.
 * Sent to the browser once with the page (its layout), then matched there, so
 * a suggestion costs no request.
 */
export async function getSuggestIndex(): Promise<SuggestEntry[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.teams, TAG.players, TAG.managers);

  const rows = await searchable();
  return [
    ...rows.teams.map(
      (row): SuggestEntry => ({
        k: "club",
        n: row.name,
        h: `/teams/${row.slug}`,
        d: row.managers?.name ?? null,
        ...(row.short_name && row.short_name !== row.name ? { a: [row.short_name] } : {}),
      }),
    ),
    ...rows.players.map(
      (row): SuggestEntry => ({
        k: "player",
        n: row.name,
        h: `/players/${row.id}`,
        d: [row.position, row.teams?.name].filter(Boolean).join(" · ") || null,
      }),
    ),
    ...rows.managers.map(
      (row): SuggestEntry => ({
        k: "manager",
        n: row.name,
        h: `/managers/${row.id}`,
        d: row.teams?.name ?? null,
        ...(row.nickname ? { a: [row.nickname] } : {}),
      }),
    ),
  ];
}
