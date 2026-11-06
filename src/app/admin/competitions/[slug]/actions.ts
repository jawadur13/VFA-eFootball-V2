"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { writeAudit } from "@/server/audit";
import { authedClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

import { ok, fail, guarded, type ActionResult } from "@/server/admin/shared";
import { planParticipants } from "@/lib/participants";

type Format = Database["public"]["Enums"]["competition_format"];
type Status = Database["public"]["Enums"]["competition_status"];
type StageType = Database["public"]["Enums"]["stage_type"];

const FORMATS: Format[] = ["round_robin", "swiss_ko", "groups_ko", "knockout"];
const STATUSES: Status[] = ["draft", "active", "completed"];
const STAGE_TYPES: StageType[] = ["league", "group", "knockout", "swiss"];

const COMPETITION_FORMATS: Record<string, Format[]> = {
  VPL: ["round_robin"],
  VCL: ["swiss_ko", "groups_ko"],
  VCC: ["knockout"],
  VSS: ["knockout"],
};

const STAGE_TYPES_BY_FORMAT: Record<string, StageType[]> = {
  round_robin: ["league"],
  swiss_ko: ["swiss", "knockout"],
  groups_ko: ["group", "knockout"],
  knockout: ["knockout"],
};

function revalidateCompetition(slug: string) {
  expire("competitions", "competition_teams", "stages", "groups");
  revalidatePath(`/admin/competitions/${slug}`);
  // The public pages are prerendered now, so they only refresh when told to.
  expire("competitions", "competition_teams", "stages", "groups");
  revalidatePath(`/competitions/${slug}`);
  expire("competitions", "competition_teams", "stages", "groups");
  revalidatePath("/competitions");
  expire("competitions", "competition_teams", "stages", "groups");
  revalidatePath("/standings");
  expire("competitions", "competition_teams", "stages", "groups");
  revalidatePath("/fixtures");
  expire("competitions", "competition_teams", "stages", "groups");
  revalidatePath("/results");
  expire("competitions", "competition_teams", "stages", "groups");
  revalidatePath("/schedule");
  expire("competitions", "competition_teams", "stages", "groups");
  revalidatePath("/");
}

// ---------------------------------------------------------------------------
// Competition configuration
// ---------------------------------------------------------------------------
export async function updateCompetitionConfig(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("competitions.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    const format = String(formData.get("format") ?? "") as Format;
    const status = String(formData.get("status") ?? "") as Status;
    const awayGoals = formData.get("away_goals") === "on";
    const twoLeggedKo = formData.get("two_legged_ko") === "on";

    if (!id) return fail("Missing competition id.");
    if (!FORMATS.includes(format)) return fail("Invalid format.");
    if (!STATUSES.includes(status)) return fail("Invalid status.");

    const { data: comp } = await supabase
      .from("competitions")
      .select("code, config, format, status")
      .eq("id", id)
      .maybeSingle();
    if (!comp) return fail("Competition not found.");
    const allowedFormats = COMPETITION_FORMATS[comp.code];
    if (allowedFormats && !allowedFormats.includes(format))
      return fail(`Format "${format}" is not valid for ${comp.code}.`);

    const { error } = await supabase
      .from("competitions")
      .update({
        format,
        status,
        // Merge, never replace: a wholesale write would drop every other setting.
        config: {
          ...((comp.config ?? {}) as Record<string, unknown>),
          away_goals: awayGoals,
          two_legged_ko: twoLeggedKo,
        },
      })
      .eq("id", id);

    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "competition.update",
      entity: "competitions",
      entityId: id,
      before: { format: comp.format, status: comp.status },
      after: { format, status },
    });

    revalidateCompetition(slug);
    return ok;
  });
}

// ---------------------------------------------------------------------------
// Participants
// ---------------------------------------------------------------------------
/**
 * Enrol and drop clubs in one go.
 *
 * The old flow was one club per round trip: pick from a dropdown, press Add,
 * wait, repeat — sixteen times for a group stage, and the dropdown got shorter
 * each time so it never sat still. This takes the whole intended list and
 * works out the difference.
 *
 * Dropping is where the care is. A club with fixtures cannot simply be
 * removed: its results, table row and group place would stay behind and it
 * would keep appearing in a competition it is no longer in. Those are refused
 * *individually* and reported by name — the additions and the other removals
 * still land, because failing the whole submission over one club would mean
 * the admin has to work out which one and redo the rest.
 */
export async function setParticipants(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("competitions.manage");
    const supabase = await authedClient();

    const competitionId = String(formData.get("competition_id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    if (!competitionId) return fail("Missing competition.");

    const wanted = new Set(formData.getAll("team_id").map(String).filter(Boolean));

    const { data: current, error: readError } = await supabase
      .from("competition_teams")
      .select("id, team_id, teams(name)")
      .eq("competition_id", competitionId);
    if (readError) return fail(readError.message);

    const enrolled = current ?? [];
    const nameOf = new Map(
      enrolled.map((row) => [row.team_id, row.teams?.name ?? "a club"]),
    );

    const { toAdd, toRemove } = planParticipants(
      enrolled.map((row) => ({ id: row.id, teamId: row.team_id })),
      wanted,
    );

    // Additions first: they cannot fail for a reason the admin can act on, and
    // doing them first means a refused removal does not hold them up.
    if (toAdd.length > 0) {
      const { error } = await supabase
        .from("competition_teams")
        .insert(
          toAdd.map((teamId) => ({ competition_id: competitionId, team_id: teamId })),
        );
      if (error) {
        // 23505 means someone enrolled a club in another tab between the read
        // and the write. Nothing is wrong with the result, so say nothing.
        if (error.code !== "23505") return fail(error.message);
      }
    }

    const refused: string[] = [];
    const removable: { id: string; teamId: string }[] = [];

    for (const row of toRemove) {
      const { count } = await supabase
        .from("matches")
        .select("id", { count: "exact", head: true })
        .eq("competition_id", competitionId)
        .or(`home_team_id.eq.${row.teamId},away_team_id.eq.${row.teamId}`);

      if ((count ?? 0) > 0) {
        const name = nameOf.get(row.teamId) ?? "a club";
        refused.push(`${name} (${count} match${count === 1 ? "" : "es"})`);
        continue;
      }
      removable.push(row);
    }

    if (removable.length > 0) {
      // No matches, so any group place is safe to clear along with the entry.
      const { data: groups } = await supabase
        .from("groups")
        .select("id, stages!inner(competition_id)")
        .eq("stages.competition_id", competitionId);

      if (groups && groups.length > 0) {
        const { error: groupError } = await supabase
          .from("group_teams")
          .delete()
          .in(
            "team_id",
            removable.map((row) => row.teamId),
          )
          .in(
            "group_id",
            groups.map((group) => group.id),
          );
        if (groupError) return fail(groupError.message);
      }

      const { error } = await supabase
        .from("competition_teams")
        .delete()
        .in(
          "id",
          removable.map((row) => row.id),
        );
      if (error) return fail(error.message);
    }

    // Only when something actually moved: saving an unchanged list is not an
    // event, and a log full of non-events is one nobody reads.
    if (toAdd.length > 0 || removable.length > 0) {
      const nameFor = (teamId: string) => nameOf.get(teamId) ?? teamId;
      await writeAudit(actor, {
        action: "competition.participants.set",
        entity: "competition_teams",
        entityId: competitionId,
        after: {
          added: toAdd,
          removed: removable.map((row) => nameFor(row.teamId)),
          kept_for_fixtures: refused,
        },
      });
    }

    revalidateCompetition(slug);

    if (refused.length > 0) {
      return fail(
        `Saved, but these clubs stayed in because they already have fixtures: ${refused.join(", ")}. Delete those matches first.`,
      );
    }
    return ok;
  });
}

export async function createStage(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("competitions.manage");
    const supabase = await authedClient();

    const competitionId = String(formData.get("competition_id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const type = String(formData.get("type") ?? "") as StageType;
    const order = Number(formData.get("order") ?? 0);

    if (!competitionId) return fail("Missing competition id.");
    if (!name) return fail("Stage name is required.");
    if (!STAGE_TYPES.includes(type)) return fail("Invalid stage type.");

    const { data: comp } = await supabase
      .from("competitions")
      .select("code, format")
      .eq("id", competitionId)
      .maybeSingle();
    if (!comp) return fail("Competition not found.");
    const allowedTypes = STAGE_TYPES_BY_FORMAT[comp.format];
    if (allowedTypes && !allowedTypes.includes(type))
      return fail(`Stage type "${type}" is not valid for ${comp.code} (${comp.format}).`);

    const { error } = await supabase.from("stages").insert({
      competition_id: competitionId,
      name,
      type,
      order: Number.isInteger(order) ? order : 0,
    });

    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "competition.stage.create",
      entity: "stages",
      entityId: competitionId,
      after: { name, type, order },
    });

    revalidateCompetition(slug);
    return ok;
  });
}

export async function deleteStage(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("competitions.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    if (!id) return fail("Missing stage id.");

    // Read before the delete, or there is nothing left to name in the log.
    const { data: stage } = await supabase
      .from("stages")
      .select("name, type")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase.from("stages").delete().eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "competition.stage.delete",
      entity: "stages",
      entityId: id,
      before: stage ?? undefined,
    });

    revalidateCompetition(slug);
    return ok;
  });
}

export async function createGroup(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("competitions.manage");
    const supabase = await authedClient();

    const stageId = String(formData.get("stage_id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const order = Number(formData.get("order") ?? 0);
    if (!stageId) return fail("Missing stage id.");
    if (!name) return fail("Group name is required.");

    const { error } = await supabase.from("groups").insert({
      stage_id: stageId,
      name,
      order: Number.isInteger(order) ? order : 0,
    });
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "competition.group.create",
      entity: "groups",
      entityId: stageId,
      after: { name, order },
    });

    revalidateCompetition(slug);
    return ok;
  });
}

export async function assignTeamToGroup(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("competitions.manage");
    const supabase = await authedClient();

    const groupId = String(formData.get("group_id") ?? "");
    const teamId = String(formData.get("team_id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    if (!groupId || !teamId) return fail("Group and team are required.");

    const { error } = await supabase
      .from("group_teams")
      .insert({ group_id: groupId, team_id: teamId });
    if (error) {
      if (error.code === "23505") return fail("Team already in this group.");
      return fail(error.message);
    }

    await writeAudit(actor, {
      action: "competition.group.assign",
      entity: "group_teams",
      entityId: groupId,
      after: { group_id: groupId, team_id: teamId },
    });

    revalidateCompetition(slug);
    return ok;
  });
}

export async function removeTeamFromGroup(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("competitions.manage");
    const supabase = await authedClient();

    const groupId = String(formData.get("group_id") ?? "");
    const teamId = String(formData.get("team_id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    if (!groupId || !teamId) return fail("Missing group or team.");

    const { error } = await supabase
      .from("group_teams")
      .delete()
      .eq("group_id", groupId)
      .eq("team_id", teamId);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "competition.group.remove",
      entity: "group_teams",
      entityId: groupId,
      before: { group_id: groupId, team_id: teamId },
    });

    revalidateCompetition(slug);
    return ok;
  });
}
