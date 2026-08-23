"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";

/**
 * Dock a club points, or award some back (rulebook §15.2).
 *
 * Stored in its own table rather than on the standings row, because
 * `recompute_stage_standings()` rebuilds that row from played matches every
 * time a result is entered — a deduction written there would last until the
 * next kick-off. The database folds these in during the rebuild and re-ranks.
 */
export async function addAdjustment(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("standings.adjust");
    const supabase = await authedClient();

    const stageId = String(formData.get("stage_id") ?? "");
    const groupId = String(formData.get("group_id") ?? "") || null;
    const teamId = String(formData.get("team_id") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    const amount = Number(formData.get("points") ?? 0);
    const direction = String(formData.get("direction") ?? "deduct");

    if (!stageId || !teamId) return fail("Choose a table and a club.");
    if (!reason) return fail("A reason is required — it is shown publicly.");
    if (!Number.isInteger(amount) || amount === 0)
      return fail("Enter a whole number of points, more than zero.");
    if (Math.abs(amount) > 100) return fail("That is more points than any club has.");

    // The form asks for a positive number and a direction, so nobody has to
    // reason about whether a deduction is typed as -3 or 3.
    const points = direction === "award" ? Math.abs(amount) : -Math.abs(amount);

    const { error } = await supabase.from("standings_adjustments").insert({
      stage_id: stageId,
      group_id: groupId,
      team_id: teamId,
      points,
      reason,
      created_by: actor.id,
    });
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "standings.adjustment.add",
      entity: "standings_adjustments",
      entityId: stageId,
      after: { team_id: teamId, group_id: groupId, points, reason },
    });

    expire("standings_adjustments");
    revalidatePath("/admin/standings");
    revalidatePath("/standings");
    return ok;
  });
}

/** Lift a ruling. The table re-ranks itself as soon as the row is gone. */
export async function removeAdjustment(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("standings.adjust");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing adjustment.");

    const { data: before } = await supabase
      .from("standings_adjustments")
      .select("stage_id, team_id, points, reason")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase.from("standings_adjustments").delete().eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "standings.adjustment.remove",
      entity: "standings_adjustments",
      entityId: id,
      before,
    });

    expire("standings_adjustments");
    revalidatePath("/admin/standings");
    revalidatePath("/standings");
    return ok;
  });
}
