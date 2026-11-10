import "server-only";

import { must } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";
import { publicClient } from "@/server/db";
import { likePattern } from "@/lib/list-params";
import { formatDate } from "@/lib/labels";

/**
 * One search across everything a visitor can reach.
 *
 * Every list on the site has its own search, and none of them help if you do
 * not already know which list the thing is in. "Karim" could be a player, a
 * manager, or a name in a headline; the point of this is not having to decide
 * before you type.
 *
 * Kept deliberately small: five per kind. A search box that returns forty
 * results is a list page in a dropdown, and the list pages already exist —
 * each group links to its own full search.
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
  hits: SearchHit[];
  /** True when a kind had more than we show, so the page can say so. */
  truncated: boolean;
};

const PER_KIND = 5;

/** Shorter than this and every club in the league matches. */
const MIN_LENGTH = 2;

export async function search(query: string): Promise<SearchResults> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.teams, TAG.players, TAG.managers, TAG.news);

  const q = query.trim().replace(/\s+/g, " ");
  if (q.length < MIN_LENGTH) return { hits: [], truncated: false };

  const pattern = likePattern(q);
  const supabase = publicClient();

  // One more than we show, so "is there more" needs no second query.
  const limit = PER_KIND + 1;

  const [teamsRes, playersRes, managersRes, newsRes] = await Promise.all([
    supabase
      .from("teams")
      .select("id, name, short_name, slug, logo_url, managers(name)")
      .or(`name.ilike.${pattern},short_name.ilike.${pattern}`)
      .limit(limit),
    supabase
      .from("players")
      .select("id, name, position, photo_url, teams(name, logo_url)")
      .eq("status", "active")
      .ilike("name", pattern)
      .limit(limit),
    supabase
      .from("managers")
      .select("id, name, nickname, photo_url, teams(name, logo_url)")
      .or(`name.ilike.${pattern},nickname.ilike.${pattern}`)
      .limit(limit),
    supabase
      .from("news")
      .select("id, title, slug, excerpt, cover_url, published_at")
      .eq("status", "published")
      .or(`title.ilike.${pattern},excerpt.ilike.${pattern}`)
      .order("published_at", { ascending: false })
      .limit(limit),
  ]);
  const teams = { data: must(teamsRes) };
  const players = { data: must(playersRes) };
  const managers = { data: must(managersRes) };
  const news = { data: must(newsRes) };

  const truncated =
    (teams.data?.length ?? 0) > PER_KIND ||
    (players.data?.length ?? 0) > PER_KIND ||
    (managers.data?.length ?? 0) > PER_KIND ||
    (news.data?.length ?? 0) > PER_KIND;

  const hits: SearchHit[] = [
    ...(teams.data ?? []).slice(0, PER_KIND).map((row): SearchHit => ({
      kind: "club",
      id: row.id,
      title: row.name,
      detail: row.managers?.name ?? row.short_name,
      href: `/teams/${row.slug}`,
      image: row.logo_url,
      club: null,
    })),
    ...(players.data ?? []).slice(0, PER_KIND).map((row): SearchHit => ({
      kind: "player",
      id: row.id,
      title: row.name,
      detail: [row.position, row.teams?.name].filter(Boolean).join(" · ") || null,
      href: `/players/${row.id}`,
      image: row.photo_url,
      club: row.teams ? { name: row.teams.name, logoUrl: row.teams.logo_url } : null,
    })),
    ...(managers.data ?? []).slice(0, PER_KIND).map((row): SearchHit => ({
      kind: "manager",
      id: row.id,
      title: row.nickname ? `${row.name} “${row.nickname}”` : row.name,
      detail: row.teams?.name ?? "No club",
      href: `/managers/${row.id}`,
      image: row.photo_url,
      club: row.teams ? { name: row.teams.name, logoUrl: row.teams.logo_url } : null,
    })),
    ...(news.data ?? []).slice(0, PER_KIND).map((row): SearchHit => ({
      kind: "article",
      id: row.id,
      title: row.title,
      detail: row.published_at ? formatDate(row.published_at) : null,
      href: `/news/${row.slug}`,
      image: row.cover_url,
      club: null,
    })),
  ];

  return { hits, truncated };
}
