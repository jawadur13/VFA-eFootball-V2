import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { fetchAll } from "@/server/public/paged";

/**
 * Every row the site search can find, read in full. PostgREST stops at 1000
 * rows without saying so, so each read is paged (`fetchAll`) over a
 * deterministic order with an `id` tie-break: names for clubs, players and
 * managers, newest first for news. Kept apart from `search.ts` (which caches
 * it) so the paging can be tested with a fake client.
 */
export async function loadSearchable(supabase: SupabaseClient<Database>) {
  const [teams, players, managers, news] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from("teams")
        .select("id, name, short_name, slug, logo_url, managers(name)")
        .order("name")
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("players")
        .select("id, name, position, photo_url, teams(name, logo_url)")
        .eq("status", "active")
        .order("name")
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("managers")
        .select("id, name, nickname, photo_url, teams(name, logo_url)")
        .order("name")
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("news")
        .select("id, title, slug, excerpt, cover_url, published_at")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    ),
  ]);
  return { teams, players, managers, news };
}
