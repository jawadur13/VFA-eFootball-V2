"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";

export type ActionResult = { error: string | null };

/**
 * Build the full season export payload (admin-only).
 *
 * Returns every competition/season table plus the persistent entities that give
 * the export context (teams/players/managers). Reads run through the RLS-scoped
 * client — admins have full read via the `*_admin_all` policies, so no service
 * key is needed. The caller streams this to the browser as a JSON download; no
 * artifact is left in Storage (see docs/12 §6).
 */
export async function exportSeason(): Promise<
  { error: string; data: null } | { error: null; data: SeasonExport }
> {
  await requireAdmin();
  const supabase = await createClient();

  const tables = [
    "competitions",
    "competition_teams",
    "stages",
    "groups",
    "group_teams",
    "competition_weeks",
    "rounds",
    "matches",
    "match_legs",
    "player_match_stats",
    "standings",
    "teams",
    "players",
    "managers",
    "news",
  ] as const;

  const dataset: Record<string, unknown[]> = {};
  for (const table of tables) {
    const { data, error } = await supabase.from(table).select("*");
    if (error) return { error: `Failed to export ${table}: ${error.message}`, data: null };
    dataset[table] = data ?? [];
  }

  return {
    error: null,
    data: {
      exported_at: new Date().toISOString(),
      version: 1,
      tables: dataset,
    },
  };
}

export type SeasonExport = {
  exported_at: string;
  version: number;
  tables: Record<string, unknown[]>;
};

/**
 * Reset the season: clears all competition data (matches, standings, stages,
 * groups, weeks, participants) and returns competitions to draft. Teams,
 * players, managers, and news persist. The heavy lifting is a single
 * security-definer RPC (`reset_season`) that runs FK-safe in one transaction.
 *
 * Requires the admin to type the confirmation phrase, checked server-side.
 */
export async function resetSeason(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const confirm = String(formData.get("confirm") ?? "").trim();
  if (confirm !== "RESET") {
    return { error: 'Type RESET to confirm.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("reset_season");
  if (error) return { error: error.message };

  // Competition/public surfaces all change after a reset.
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
  return { error: null };
}
