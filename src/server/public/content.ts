import "server-only";

import { must, mustMaybe } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";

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
    .select("id, title, body, excerpt, cover_url, published_at, profiles(display_name)")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle());
  return data ?? null;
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
