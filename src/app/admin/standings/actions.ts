"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";

/**
 * Record the admin's order for teams the database cannot separate (D19–D21).
 *
 * The decision is stored per team as a position, not as a single "winner", so
 * a three-way tie is expressible. Writing it re-ranks the table immediately,
 * and the engine discards it by itself the moment a result separates the teams
 * (D20) — so this is never a permanent thumb on the scale.
 */
export async function resolveTie(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("standings.resolve");
    const supabase = await authedClient();

    const stageId = String(formData.get("stage_id") ?? "");
    const groupId = String(formData.get("group_id") ?? "") || null;
    const order = String(formData.get("order") ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);

    if (!stageId) return fail("Missing stage.");
    if (order.length < 2) return fail("A tie needs at least two teams.");
    if (new Set(order).size !== order.length)
      return fail("The same club appears twice in the order.");

    const { error } = await supabase.from("standings_overrides").upsert(
      order.map((teamId, index) => ({
        stage_id: stageId,
        group_id: groupId,
        team_id: teamId,
        position: index + 1,
        set_by: actor.id,
      })),
      { onConflict: "stage_id,group_id,team_id" },
    );
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "standings.tie.resolve",
      entity: "standings_overrides",
      entityId: stageId,
      after: { group_id: groupId, order },
    });

    expire("standings_overrides");
    revalidatePath("/admin/standings");
    expire("standings_overrides");
    revalidatePath("/standings");
    return ok;
  });
}

/** Drop the decision and let the table sit level again. */
export async function clearTie(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("standings.resolve");
    const supabase = await authedClient();

    const stageId = String(formData.get("stage_id") ?? "");
    const groupId = String(formData.get("group_id") ?? "") || null;
    const teamIds = String(formData.get("order") ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);

    if (!stageId || teamIds.length === 0) return fail("Missing tie.");

    let query = supabase
      .from("standings_overrides")
      .delete()
      .eq("stage_id", stageId)
      .in("team_id", teamIds);
    query = groupId ? query.eq("group_id", groupId) : query.is("group_id", null);

    const { error } = await query;
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "standings.tie.clear",
      entity: "standings_overrides",
      entityId: stageId,
      before: { group_id: groupId, teams: teamIds },
    });

    expire("standings_overrides");
    revalidatePath("/admin/standings");
    expire("standings_overrides");
    revalidatePath("/standings");
    return ok;
  });
}
