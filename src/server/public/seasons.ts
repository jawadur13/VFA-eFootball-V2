import "server-only";

import { must, mustMaybe } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

export type Season = Database["public"]["Tables"]["seasons"]["Row"];

/**
 * The live season. Every public page that does not name a season explicitly is
 * scoped to this one, so `/standings` always means "now" and the archive lives
 * under `/seasons/<slug>` (D15).
 */
export async function getCurrentSeason(): Promise<Season | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.seasons);
  const supabase = publicClient();
  const data = mustMaybe(await supabase
    .from("seasons")
    .select("*")
    .eq("status", "active")
    .maybeSingle());
  return data ?? null;
}

export async function getSeasonBySlug(slug: string): Promise<Season | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.seasons);
  const supabase = publicClient();
  const data = mustMaybe(await supabase
    .from("seasons")
    .select("*")
    .eq("slug", slug)
    .maybeSingle());
  return data ?? null;
}

/** Newest first — the archive index. */
export async function listSeasons(): Promise<Season[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.seasons);
  const supabase = publicClient();
  const data = must(await supabase
    .from("seasons")
    .select("*")
    .order("number", { ascending: false }));
  return data ?? [];
}

/**
 * What the season switcher offers: the live season plus every closed one.
 * An upcoming season has nothing to show, so it stays out until it starts.
 */
export async function listSwitchableSeasons(): Promise<
  { slug: string; name: string; live: boolean }[]
> {
  const seasons = await listSeasons();
  return seasons
    .filter((season) => season.status !== "upcoming")
    .map((season) => ({
      slug: season.slug,
      name: season.name,
      live: season.status === "active",
    }));
}

/**
 * Resolve the season a page should show: the named one, or the live one.
 * Returns null only when the database has no season at all.
 */
export async function resolveSeason(slug?: string): Promise<Season | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.seasons);
  return slug ? getSeasonBySlug(slug) : getCurrentSeason();
}
