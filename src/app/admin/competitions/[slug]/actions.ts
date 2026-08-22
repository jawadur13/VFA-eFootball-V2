"use server";

import { revalidatePath } from "next/cache";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

import { ok, fail, type ActionResult } from "@/server/admin/shared";
export type { ActionResult };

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
  revalidatePath(`/admin/competitions/${slug}`);
  // The public pages are prerendered now, so they only refresh when told to.
  revalidatePath(`/competitions/${slug}`);
  revalidatePath("/competitions");
  revalidatePath("/standings");
  revalidatePath("/fixtures");
  revalidatePath("/results");
  revalidatePath("/schedule");
  revalidatePath("/");
}

// ---------------------------------------------------------------------------
// Competition configuration
// ---------------------------------------------------------------------------
export async function updateCompetitionConfig(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("competitions.manage");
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
    .select("code, config")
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
  revalidateCompetition(slug);
  return ok;
}

// ---------------------------------------------------------------------------
// Participants
// ---------------------------------------------------------------------------
export async function addParticipant(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("competitions.manage");
  const supabase = await authedClient();

  const competitionId = String(formData.get("competition_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const teamId = String(formData.get("team_id") ?? "");
  if (!competitionId || !teamId) return fail("Team is required.");

  const { error } = await supabase
    .from("competition_teams")
    .insert({ competition_id: competitionId, team_id: teamId });

  if (error) {
    if (error.code === "23505") return fail("Team is already a participant.");
    return fail(error.message);
  }
  revalidateCompetition(slug);
  return ok;
}

export async function removeParticipant(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("competitions.manage");
  const supabase = await authedClient();

  // DeleteButton submits the competition_teams row id under `id`.
  const id = String(formData.get("id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  if (!id) return fail("Missing participant id.");

  const { error } = await supabase
    .from("competition_teams")
    .delete()
    .eq("id", id);
  if (error) return fail(error.message);
  revalidateCompetition(slug);
  return ok;
}

// ---------------------------------------------------------------------------
// Stages & groups
// ---------------------------------------------------------------------------
export async function createStage(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("competitions.manage");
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
  revalidateCompetition(slug);
  return ok;
}

export async function deleteStage(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("competitions.manage");
  const supabase = await authedClient();

  const id = String(formData.get("id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  if (!id) return fail("Missing stage id.");

  const { error } = await supabase.from("stages").delete().eq("id", id);
  if (error) return fail(error.message);
  revalidateCompetition(slug);
  return ok;
}

export async function createGroup(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("competitions.manage");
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
  revalidateCompetition(slug);
  return ok;
}

export async function assignTeamToGroup(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("competitions.manage");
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
  revalidateCompetition(slug);
  return ok;
}

export async function removeTeamFromGroup(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("competitions.manage");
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
  revalidateCompetition(slug);
  return ok;
}
