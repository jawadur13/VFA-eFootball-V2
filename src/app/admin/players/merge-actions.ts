"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";

/**
 * Merge one player into another.
 *
 * The cure for a duplicate, and the reason the rest of the identity work is
 * worth doing at all: without this, a mistake made once is permanent. Five
 * tables point at a player, and every one of them moves before the loser is
 * deleted, so nothing is lost and the totals still add up afterwards.
 *
 * Destructive, deliberately narrow, and fully audited.
 */
export async function mergePlayers(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireCapability("players.manage");
    const supabase = await authedClient();

    const keepId = String(formData.get("keep_id") ?? "");
    const mergeId = String(formData.get("merge_id") ?? "");

    if (!keepId || !mergeId) return fail("Choose both players.");
    if (keepId === mergeId) return fail("That is the same player twice.");

    const { data: both } = await supabase
      .from("players")
      .select("id, name")
      .in("id", [keepId, mergeId]);

    const keep = (both ?? []).find((player) => player.id === keepId);
    const merge = (both ?? []).find((player) => player.id === mergeId);
    if (!keep || !merge) return fail("Player not found.");

    // One transaction in the database: every table moves, the duplicate is
    // deleted and the audit row is written, or none of it happens. The
    // function checks the capability again itself.
    const { error } = await supabase.rpc("merge_players", {
      p_keep: keepId,
      p_merge: mergeId,
    });
    if (error) return fail("The merge could not be completed. Nothing was changed.");

    expire("players", "player_match_stats", "roster_memberships", "matches");
    revalidatePath("/admin/players");
    revalidatePath(`/players/${keepId}`);

    return ok;
  });
}
