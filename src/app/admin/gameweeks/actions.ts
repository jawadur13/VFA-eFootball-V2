"use server";

import { invalidate } from "@/server/admin/invalidate";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, isUniqueViolation, type ActionResult, dbFail, dbMessage } from "@/server/admin/shared";
import { getCurrentSeason } from "@/server/public/seasons";
import { parseLeagueLocal } from "@/lib/league-time";
import { MAX_PRIORITY_MINUTES, parsePriorityMinutes } from "@/lib/priority-time";

function revalidateGameweeks() {
  invalidate(["gameweeks"], ["/admin/gameweeks", "/schedule", "/"]);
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
          : dbMessage(error),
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
          : dbMessage(error),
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
    if (clearError) return dbFail(clearError);

    const { error } = await supabase
      .from("gameweeks")
      .update({ is_current: true })
      .eq("id", id);
    if (error) return dbFail(error);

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
    if (error) return dbFail(error);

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

/**
 * How long priority time is: the last minutes before every deadline this season.
 *
 * It is a column of the season, so it takes `season.manage`, not the
 * `gameweeks.manage` the rest of this file asks for; the row policy does too.
 */
export async function setPriorityMinutes(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("season.manage");
    const supabase = await authedClient();

    const minutes = parsePriorityMinutes(String(formData.get("priority_minutes") ?? ""));
    if (minutes === null)
      return fail(`Priority time must be a whole number of minutes, from 0 to ${MAX_PRIORITY_MINUTES}.`);

    const { data: before, error: readError } = await supabase
      .from("seasons")
      .select("id, priority_minutes")
      .eq("status", "active")
      .maybeSingle();
    if (readError) return dbFail(readError);
    if (!before) return fail("There is no active season.");
    if (before.priority_minutes === minutes) return ok;

    const { error } = await supabase
      .from("seasons")
      .update({ priority_minutes: minutes })
      .eq("id", before.id);
    if (error) return dbFail(error);

    await writeAudit(actor, {
      action: "gameweek.priority_time",
      entity: "seasons",
      entityId: before.id,
      before: { priority_minutes: before.priority_minutes },
      after: { priority_minutes: minutes },
    });
    invalidate(["seasons"], ["/admin/gameweeks", "/schedule", "/matchday", "/"]);
    return ok;
  });
}

/** Form-friendly wrapper: a plain <form action> cannot return a value. */
export async function makeCurrentGameweek(formData: FormData): Promise<void> {
  await setCurrentGameweek(ok, formData);
}
