import "server-only";

import { must, mustMaybe } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

export type Gameweek = Database["public"]["Tables"]["gameweeks"]["Row"];

/**
 * Gameweeks are the season's calendar — there are no kickoff times (D1), so a
 * match belongs to a Gameweek and nothing finer. Deadlines are informational
 * only: nothing is enforced or auto-postponed (D6).
 */
export async function listGameweeks(seasonId: string): Promise<Gameweek[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.gameweeks);
  const supabase = publicClient();
  const data = must(await supabase
    .from("gameweeks")
    .select("*")
    .eq("season_id", seasonId)
    .order("number"));
  return data ?? [];
}

/**
 * "Now" is whichever Gameweek an admin marked current (D26/D32) — never derived
 * from dates, because results arrive whenever managers get round to playing.
 */
export async function getCurrentGameweek(seasonId: string): Promise<Gameweek | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.gameweeks);
  const supabase = publicClient();
  const data = mustMaybe(await supabase
    .from("gameweeks")
    .select("*")
    .eq("season_id", seasonId)
    .eq("is_current", true)
    .maybeSingle());
  return data ?? null;
}
