"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { getManagerContext } from "@/server/manager";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { applySquadEdit, readSquadEdit } from "@/server/admin/squad-edit";

/**
 * A manager setting a shirt number or an armband on their own squad.
 *
 * Everything else about a player still belongs to an admin: signing, releasing,
 * the name, the position. These two are the club's own business and asking
 * somebody else to type them was always going to end in nobody typing them.
 *
 * The club is read from the session rather than the form, so there is no team
 * id to tamper with — and RLS and the column guard would refuse it anyway.
 */
export async function updateOwnSquadPlayer(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const { actor, team } = await getManagerContext();
    if (!team) return fail("You do not have a club yet.");

    const playerId = String(formData.get("player_id") ?? "");
    if (!playerId) return fail("Missing player.");

    const edit = readSquadEdit(formData);
    if ("error" in edit) return fail(edit.error);

    const supabase = await authedClient();

    // Their own squad, checked here so a stray id gets a sentence rather than
    // a silent no-op from RLS.
    const { data: player } = await supabase
      .from("players")
      .select("id, name, team_id")
      .eq("id", playerId)
      .maybeSingle();
    if (!player || player.team_id !== team.id) return fail("Not one of your players.");

    const problem = await applySquadEdit(supabase, team.id, playerId, edit);
    if (problem) return fail(problem);

    await writeAudit(actor, {
      action: "squad.manager_update",
      entity: "players",
      entityId: playerId,
      after: {
        player: player.name,
        jersey_no: edit.jerseyNo,
        captain_rank: edit.captainRank,
      },
    });

    expire("players");
    revalidatePath("/dashboard/squad");
    expire("players");
    revalidatePath(`/teams/${team.slug}`);
    return ok;
  });
}
