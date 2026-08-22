import "server-only";

import { publicClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

export type Season = Database["public"]["Tables"]["seasons"]["Row"];

/**
 * The live season. Every public page that does not name a season explicitly is
 * scoped to this one, so `/standings` always means "now" and the archive lives
 * under `/seasons/<slug>` (D15).
 */
export async function getCurrentSeason(): Promise<Season | null> {
  const supabase = publicClient();
  const { data } = await supabase
    .from("seasons")
    .select("*")
    .eq("status", "active")
    .maybeSingle();
  return data ?? null;
}

export async function getSeasonBySlug(slug: string): Promise<Season | null> {
  const supabase = publicClient();
  const { data } = await supabase
    .from("seasons")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  return data ?? null;
}

/** Newest first — the archive index. */
export async function listSeasons(): Promise<Season[]> {
  const supabase = publicClient();
  const { data } = await supabase
    .from("seasons")
    .select("*")
    .order("number", { ascending: false });
  return data ?? [];
}

/**
 * Resolve the season a page should show: the named one, or the live one.
 * Returns null only when the database has no season at all.
 */
export async function resolveSeason(slug?: string): Promise<Season | null> {
  return slug ? getSeasonBySlug(slug) : getCurrentSeason();
}
