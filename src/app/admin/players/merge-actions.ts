"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { planStatMerge } from "@/lib/merge-stats";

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
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const keepId = String(formData.get("keep_id") ?? "");
    const mergeId = String(formData.get("merge_id") ?? "");

    if (!keepId || !mergeId) return fail("Choose both players.");
    if (keepId === mergeId) return fail("That is the same player twice.");

    const { data: both } = await supabase
      .from("players")
      .select("id, name, team_id, status")
      .in("id", [keepId, mergeId]);

    const keep = (both ?? []).find((player) => player.id === keepId);
    const merge = (both ?? []).find((player) => player.id === mergeId);
    if (!keep || !merge) return fail("Player not found.");

    /*
      `player_match_stats` is unique on (match_id, player_id), so the one case
      that needs arithmetic is a match both rows appear in — the same person
      entered twice under two names. Their goals and assists are added
      together on the surviving row and the duplicate row is deleted.

      This is the only place a merge computes anything. Everything else is a
      change of pointer.
    */
    const [{ data: keepStats }, { data: mergeStats }] = await Promise.all([
      supabase
        .from("player_match_stats")
        .select("id, match_id, goals, assists")
        .eq("player_id", keepId),
      supabase
        .from("player_match_stats")
        .select("id, match_id, goals, assists")
        .eq("player_id", mergeId),
    ]);

    const plan = planStatMerge(
      (keepStats ?? []).map((row) => ({
        id: row.id,
        matchId: row.match_id,
        goals: row.goals,
        assists: row.assists,
      })),
      (mergeStats ?? []).map((row) => ({
        id: row.id,
        matchId: row.match_id,
        goals: row.goals,
        assists: row.assists,
      })),
    );

    for (const row of plan.combine) {
      const { error } = await supabase
        .from("player_match_stats")
        .update({ goals: row.goals, assists: row.assists })
        .eq("id", row.id);
      if (error) return fail(`Stats: ${error.message}`);
    }

    if (plan.drop.length > 0) {
      const { error } = await supabase
        .from("player_match_stats")
        .delete()
        .in("id", plan.drop);
      if (error) return fail(`Stats: ${error.message}`);
    }

    if (plan.move.length > 0) {
      const { error } = await supabase
        .from("player_match_stats")
        .update({ player_id: keepId })
        .in("id", plan.move);
      if (error) return fail(`Stats: ${error.message}`);
    }

    const combined = plan.combine.length;

    // Everything else is a pointer, and every one of them must move or the
    // delete below will be refused — which is the database keeping us honest.
    const moves: {
      table: "roster_memberships" | "player_awards";
      column: "player_id";
    }[] = [
      { table: "roster_memberships", column: "player_id" },
      { table: "player_awards", column: "player_id" },
    ];

    for (const move of moves) {
      const { error } = await supabase
        .from(move.table)
        .update({ player_id: keepId })
        .eq("player_id", mergeId);
      if (error) return fail(`${move.table}: ${error.message}`);
    }

    const { error: motm } = await supabase
      .from("matches")
      .update({ motm_player_id: keepId })
      .eq("motm_player_id", mergeId);
    if (motm) return fail(`Man of the match: ${motm.message}`);

    const { error: awards } = await supabase
      .from("season_awards")
      .update({ player_id: keepId })
      .eq("player_id", mergeId);
    if (awards) return fail(`Honours: ${awards.message}`);

    const { error: gone } = await supabase.from("players").delete().eq("id", mergeId);
    if (gone) return fail(`Could not remove the duplicate: ${gone.message}`);

    await writeAudit(actor, {
      action: "player.merge",
      entity: "players",
      entityId: keepId,
      before: { merged_player: merge.name, merged_id: mergeId },
      after: { kept: keep.name, combined_match_rows: combined },
    });

    expire("players", "player_match_stats", "roster_memberships", "matches");
    revalidatePath("/admin/players");
    expire("players", "player_match_stats", "roster_memberships", "matches");
    revalidatePath(`/players/${keepId}`);

    return ok;
  });
}
