"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import type { Database } from "@/lib/database.types";

type AwardKind = Database["public"]["Enums"]["player_award_kind"];
type AwardInsert = Database["public"]["Tables"]["player_awards"]["Insert"];

/**
 * Player of the week and player of the tournament.
 *
 * One action for both, because they are one row in one table with one parent
 * apiece. Nothing is computed: the admin picks, and the screen only lays out
 * who did what so the picking is informed.
 */

function revalidateAwards() {
  expire("player_awards");
  revalidatePath("/admin/awards");
  expire("player_awards");
  revalidatePath("/matchday");
  expire("player_awards");
  revalidatePath("/schedule");
  expire("player_awards");
  revalidatePath("/honours");
  expire("player_awards");
  revalidatePath("/");
}

export async function savePlayerAward(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("results.enter");
    const supabase = await authedClient();

    const kind = String(formData.get("kind") ?? "") as AwardKind;
    const parentId = String(formData.get("parent_id") ?? "");
    const playerId = String(formData.get("player_id") ?? "").trim();
    const note = String(formData.get("note") ?? "").trim();

    if (kind !== "player_of_the_week" && kind !== "player_of_the_tournament") {
      return fail("Unknown award.");
    }
    if (!parentId) return fail("Missing Gameweek or competition.");

    const column = kind === "player_of_the_week" ? "gameweek_id" : "competition_id";

    const { data: existing } = await supabase
      .from("player_awards")
      .select("id, player_id, subject_name")
      .eq(column, parentId)
      .maybeSingle();

    // An empty player is how an award is taken back.
    if (!playerId) {
      if (!existing) return ok;
      const { error } = await supabase
        .from("player_awards")
        .delete()
        .eq("id", existing.id);
      if (error) return fail(error.message);

      await writeAudit(actor, {
        action: "award.player.clear",
        entity: "player_awards",
        entityId: existing.id,
        before: { player_id: existing.player_id, kind },
        after: null,
      });
      revalidateAwards();
      return ok;
    }

    // No current club is needed: after "Release all squads" every player is a
    // free agent, and a past Gameweek still has its winner. The database
    // judges the pick by the squads of that Gameweek (or that competition's
    // season) and stores the club and its name as they were (0038).
    const { data: player } = await supabase
      .from("players")
      .select("id, name")
      .eq("id", playerId)
      .maybeSingle();
    if (!player) return fail("Player not found.");

    /*
      `subject_name` is the name as it is today, which is the whole point: the
      honours board has always recorded who won something under the name they
      had at the time, and a rename should not rewrite that.
    */
    const row: AwardInsert = {
      kind,
      gameweek_id: kind === "player_of_the_week" ? parentId : null,
      competition_id: kind === "player_of_the_tournament" ? parentId : null,
      player_id: player.id,
      subject_name: player.name,
      note: note || null,
    };

    const { data: saved, error } = existing
      ? await supabase
          .from("player_awards")
          .update(row)
          .eq("id", existing.id)
          .select("id")
          .maybeSingle()
      : await supabase.from("player_awards").insert(row).select("id").maybeSingle();

    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "award.player.save",
      entity: "player_awards",
      entityId: saved?.id ?? existing?.id ?? null,
      before: existing ? { player_id: existing.player_id } : null,
      after: { player_id: player.id, kind, note: note || null },
    });

    revalidateAwards();
    return ok;
  });
}
