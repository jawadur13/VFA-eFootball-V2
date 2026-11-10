import "server-only";

import { must, mustMaybe } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import type { NameEntry } from "@/lib/name-links";

/** News and the published rulebook — the two content surfaces. */

export type NewsSummary = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  coverUrl: string | null;
  publishedAt: string | null;
};

export async function listNews(limit?: number): Promise<NewsSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.news, TAG.rules);
  const supabase = publicClient();
  let query = supabase
    .from("news")
    .select("id, title, slug, excerpt, cover_url, published_at")
    .eq("status", "published")
    .order("published_at", { ascending: false });
  if (limit) query = query.limit(limit);

  const data = must(await query);
  return (data ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    slug: n.slug,
    excerpt: n.excerpt,
    coverUrl: n.cover_url,
    publishedAt: n.published_at,
  }));
}

export async function getArticle(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.news, TAG.rules);
  const supabase = publicClient();
  const data = mustMaybe(await supabase
    .from("news")
    .select("id, title, body, excerpt, cover_url, published_at")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle());
  if (!data) return null;
  /*
    The author's name comes from news_authors (0043), not an embedded
    profiles(display_name): profiles is hidden from anonymous visitors by RLS,
    so the embed was always null on the public site.
  */
  const author = mustMaybe(await supabase
    .from("news_authors")
    .select("display_name")
    .eq("news_id", data.id)
    .maybeSingle());
  return { ...data, profiles: author ? { display_name: author.display_name } : null };
}

/**
 * The rulebook the public sees is the latest **publication**, never the live
 * draft tree (D24) — an admin can restructure the rules for next season without
 * anyone seeing half-finished text.
 */
export async function getPublishedRulebook(): Promise<{
  content: unknown;
  publishedAt: string;
} | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.rules);
  const supabase = publicClient();
  const data = mustMaybe(await supabase
    .from("rule_publications")
    .select("content, published_at")
    .order("published_at", { ascending: false })
    .limit(1)
    .maybeSingle());

  return data ? { content: data.content, publishedAt: data.published_at } : null;
}

/**
 * Every player and club name, with the page it links to: the index an article
 * is linked against.
 *
 * One small read (a few hundred short rows), cached under the tags an admin
 * already expires when a player or club is added, renamed or retired. Retired
 * players are kept: their profile page still exists, and an old article about
 * them should still link. Matching and linking are pure (`@/lib/name-links`).
 */
export async function getNameIndex(): Promise<NameEntry[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.players, TAG.teams);
  const supabase = publicClient();
  const [playersRes, teamsRes] = await Promise.all([
    supabase.from("players").select("id, name").order("name"),
    supabase.from("teams").select("name, slug").order("name"),
  ]);
  const players = must(playersRes);
  const teams = must(teamsRes);
  return [
    ...(teams ?? []).map((t): NameEntry => ({ name: t.name, href: `/teams/${t.slug}`, kind: "club" })),
    ...(players ?? []).map((p): NameEntry => ({ name: p.name, href: `/players/${p.id}`, kind: "player" })),
  ];
}
