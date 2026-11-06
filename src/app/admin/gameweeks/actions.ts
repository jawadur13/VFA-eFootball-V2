"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, isUniqueViolation, type ActionResult } from "@/server/admin/shared";
import { getCurrentSeason } from "@/server/public/seasons";
import { parseLeagueLocal } from "@/lib/league-time";

function revalidateGameweeks() {
  expire("gameweeks");
  revalidatePath("/admin/gameweeks");
  expire("gameweeks");
  revalidatePath("/schedule");
  expire("gameweeks");
  revalidatePath("/");
}

type Parsed =
  | { error: string }
  | { number: number; name: string | null; startDate: string; deadline: string };

function parseForm(formData: FormData): Parsed {
  const number = Number(formData.get("number") ?? 0);
  const name = String(formData.get("name") ?? "").trim();
  const startDate = String(formData.get("start_date") ?? "").trim();
  const deadline = String(formData.get("deadline") ?? "").trim();

  if (!Number.isInteger(number) || number < 1)
    return { error: "Gameweek number must be a positive whole number." };
  if (!startDate) return { error: "Start date is required." };
  if (!deadline) return { error: "Deadline is required." };

  let deadlineIso: string;
  try {
    deadlineIso = parseLeagueLocal(deadline).toISOString();
  } catch {
    return { error: "The deadline is not a valid date and time." };
  }
  if (new Date(deadlineIso) < new Date(`${startDate}T00:00:00+06:00`))
    return { error: "The deadline cannot be before the start date." };

  return { number, name: name || null, startDate, deadline: deadlineIso };
}

export async function createGameweek(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("gameweeks.manage");
    const supabase = await authedClient();

    const season = await getCurrentSeason();
    if (!season) return fail("There is no active season to add a Gameweek to.");

    const parsed = parseForm(formData);
    if ("error" in parsed) return fail(parsed.error);

    const { data, error } = await supabase
      .from("gameweeks")
      .insert({
        season_id: season.id,
        number: parsed.number,
        name: parsed.name,
        start_date: parsed.startDate,
        deadline: parsed.deadline,
      })
      .select("id")
      .single();

    if (error) {
      return fail(
        isUniqueViolation(error)
          ? `Gameweek ${parsed.number} already exists in ${season.name}.`
          : error.message,
      );
    }

    await writeAudit(actor, {
      action: "gameweek.create",
      entity: "gameweeks",
      entityId: data.id,
      after: { number: parsed.number, deadline: parsed.deadline },
    });
    revalidateGameweeks();
    return ok;
  });
}

export async function updateGameweek(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("gameweeks.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing Gameweek id.");

    const parsed = parseForm(formData);
    if ("error" in parsed) return fail(parsed.error);

    const status =
      String(formData.get("status") ?? "active") === "completed" ? "completed" : "active";

    const { data: before } = await supabase
      .from("gameweeks")
      .select("number, name, start_date, deadline, status")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase
      .from("gameweeks")
      .update({
        number: parsed.number,
        name: parsed.name,
        start_date: parsed.startDate,
        deadline: parsed.deadline,
        status,
      })
      .eq("id", id);

    if (error) {
      return fail(
        isUniqueViolation(error)
          ? `Gameweek ${parsed.number} already exists this season.`
          : error.message,
      );
    }

    await writeAudit(actor, {
      action: "gameweek.update",
      entity: "gameweeks",
      entityId: id,
      before,
      after: { number: parsed.number, status },
    });
    revalidateGameweeks();
    return ok;
  });
}

/**
 * Mark the Gameweek the site should treat as "now" (D26/D32).
 *
 * There are no kickoff times, and results arrive whenever managers get round to
 * playing, so "current" is an explicit choice rather than something derived
 * from dates. A partial unique index keeps it to one per season.
 */
export async function setCurrentGameweek(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("gameweeks.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing Gameweek id.");

    const season = await getCurrentSeason();
    if (!season) return fail("There is no active season.");

    // Clear first: the index allows only one current Gameweek per season.
    const { error: clearError } = await supabase
      .from("gameweeks")
      .update({ is_current: false })
      .eq("season_id", season.id)
      .eq("is_current", true);
    if (clearError) return fail(clearError.message);

    const { error } = await supabase
      .from("gameweeks")
      .update({ is_current: true })
      .eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "gameweek.set_current",
      entity: "gameweeks",
      entityId: id,
    });
    revalidateGameweeks();
    return ok;
  });
}

export async function deleteGameweek(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("gameweeks.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing Gameweek id.");

    const { data: before } = await supabase
      .from("gameweeks")
      .select("number, name")
      .eq("id", id)
      .maybeSingle();

    // matches.gameweek_id is ON DELETE SET NULL: the matches survive, they just
    // become unscheduled again (and so drop off the public fixture list, D36).
    const { error } = await supabase.from("gameweeks").delete().eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "gameweek.delete",
      entity: "gameweeks",
      entityId: id,
      before,
    });
    revalidateGameweeks();
    return ok;
  });
}

/** Form-friendly wrapper: a plain <form action> cannot return a value. */
export async function makeCurrentGameweek(formData: FormData): Promise<void> {
  await setCurrentGameweek({ error: null }, formData);
}
