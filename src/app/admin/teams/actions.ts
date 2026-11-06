"use server";

import { invalidate } from "@/server/admin/invalidate";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, isUniqueViolation, type ActionResult, dbFail, dbMessage } from "@/server/admin/shared";
import { slugify } from "@/lib/utils";
import { bioOverLimitMessage } from "@/lib/limits";

function revalidateTeams() {
  invalidate(["teams"], ["/admin/teams", "/teams"]);
}

export async function createTeam(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("teams.manage");
    const supabase = await authedClient();

    const name = String(formData.get("name") ?? "").trim();
    const shortName = String(formData.get("short_name") ?? "").trim();
    const founded = String(formData.get("founded") ?? "").trim();

    if (!name || !shortName) return fail("Name and short name are required.");

    const { data, error } = await supabase
      .from("teams")
      .insert({
        name,
        short_name: shortName,
        slug: slugify(name),
        founded: founded || null,
      })
      .select("id")
      .single();

    if (error) {
      return fail(
        isUniqueViolation(error)
          ? "A club with that name already exists."
          : dbMessage(error),
      );
    }

    await writeAudit(actor, {
      action: "team.create",
      entity: "teams",
      entityId: data.id,
      after: { name, short_name: shortName },
    });
    revalidateTeams();
    return ok;
  });
}

export async function updateTeam(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("teams.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const shortName = String(formData.get("short_name") ?? "").trim();
    const founded = String(formData.get("founded") ?? "").trim();
    const bio = String(formData.get("bio") ?? "").trim();
    const logoUrl = String(formData.get("logo_url") ?? "").trim();

    if (!id) return fail("Missing club id.");
    if (!name || !shortName) return fail("Name and short name are required.");
    const bioProblem = bioOverLimitMessage(bio);
    if (bioProblem) return fail(bioProblem);

    const { data: before } = await supabase
      .from("teams")
      .select("name, short_name, founded")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase
      .from("teams")
      .update({
        name,
        short_name: shortName,
        slug: slugify(name),
        founded: founded || null,
        bio: bio || null,
        logo_url: logoUrl || null,
      })
      .eq("id", id);

    if (error) {
      return fail(
        isUniqueViolation(error)
          ? "A club with that name already exists."
          : dbMessage(error),
      );
    }

    await writeAudit(actor, {
      action: "team.update",
      entity: "teams",
      entityId: id,
      before,
      after: { name, short_name: shortName },
    });
    revalidateTeams();
    return ok;
  });
}

/**
 * Clubs are never deleted (D30) — history would go with them. A club that
 * leaves the league is retired: it disappears from participant pickers and
 * stays visible on archived seasons.
 */
export async function setTeamStatus(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("teams.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const status = String(formData.get("status") ?? "") === "retired" ? "retired" : "active";
    if (!id) return fail("Missing club id.");

    const { error } = await supabase.from("teams").update({ status }).eq("id", id);
    if (error) return dbFail(error);

    await writeAudit(actor, {
      action: status === "retired" ? "team.retire" : "team.reinstate",
      entity: "teams",
      entityId: id,
      after: { status },
    });
    revalidateTeams();
    return ok;
  });
}
