"use server";

import { invalidate } from "@/server/admin/invalidate";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, dbFail, type ActionResult } from "@/server/admin/shared";
import { parseLeagueLocal } from "@/lib/league-time";

/** Friendlies show on /friendlies and on every club, player, manager and match page that counts them. */
function refresh(id?: string) {
  invalidate(["friendly_matches", "friendly_player_stats"], [
    "/admin/friendlies",
    ...(id ? [`/admin/friendlies/${id}`] : []),
    "/friendlies",
  ]);
}

const text = (v: FormDataEntryValue | null) => String(v ?? "").trim();

function kickoff(raw: string): string | null | Error {
  if (!raw) return null;
  try {
    return parseLeagueLocal(raw).toISOString();
  } catch {
    return new Error("Enter the date and time in full.");
  }
}

export type CreateResult = ActionResult & { id?: string };

/** A new friendly between two active VFA clubs. */
export async function createFriendly(_prev: CreateResult, formData: FormData): Promise<CreateResult> {
  let created: string | undefined;
  const result = await guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const season = text(formData.get("season_id"));
    const home = text(formData.get("home_team_id"));
    const away = text(formData.get("away_team_id"));
    const when = kickoff(text(formData.get("kickoff")));
    if (!season) return fail("Choose a season.");
    if (!home || !away) return fail("Choose both clubs.");
    if (home === away) return fail("A club cannot play itself.");
    if (when instanceof Error) return fail(when.message);
    const supabase = await authedClient();
    const { data, error } = await supabase
      .from("friendly_matches")
      .insert({ season_id: season, home_team_id: home, away_team_id: away, kickoff_at: when })
      .select("id")
      .single();
    if (error || !data) return dbFail(error);
    created = data.id;
    await writeAudit(actor, {
      action: "friendly.create",
      entity: "friendly_matches",
      entityId: data.id,
      after: { season_id: season, home_team_id: home, away_team_id: away, kickoff_at: when },
    });
    refresh(data.id);
    return ok;
  });
  return { ...result, id: result.error ? undefined : created };
}

/** The clubs, the date and the note. The result is saved separately. */
export async function updateFriendlyDetails(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const id = text(formData.get("id"));
    const home = text(formData.get("home_team_id"));
    const away = text(formData.get("away_team_id"));
    const note = text(formData.get("note"));
    const when = kickoff(text(formData.get("kickoff")));
    if (!id) return fail("Missing friendly.");
    if (!home || !away) return fail("Choose both clubs.");
    if (home === away) return fail("A club cannot play itself.");
    if (when instanceof Error) return fail(when.message);
    if (note.length > 280) return fail("Keep the note under 280 characters.");
    const supabase = await authedClient();
    const { error } = await supabase
      .from("friendly_matches")
      .update({ home_team_id: home, away_team_id: away, kickoff_at: when, note: note || null })
      .eq("id", id);
    if (error) return dbFail(error);
    await writeAudit(actor, {
      action: "friendly.update",
      entity: "friendly_matches",
      entityId: id,
      after: { home_team_id: home, away_team_id: away, kickoff_at: when, note: note || null },
    });
    refresh(id);
    return ok;
  });
}

export type ResultInput = {
  id: string;
  status: "scheduled" | "played" | "postponed";
  homeScore: number | null;
  awayScore: number | null;
  motmPlayerId: string | null;
  lines: { playerId: string; teamId: string; goals: number; assists: number }[];
};

const whole = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 99;

/** Status, score, player of the match and every goal and assist, saved together. */
export async function saveFriendlyResult(input: ResultInput): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("results.enter");
    if (!input.id) return fail("Missing friendly.");
    if (!["scheduled", "played", "postponed"].includes(input.status)) return fail("Choose a valid status.");
    const played = input.status === "played";
    if (played && (!whole(input.homeScore) || !whole(input.awayScore))) return fail("Enter both scores.");
    const lines = played ? input.lines.filter((l) => l.goals > 0 || l.assists > 0) : [];
    if (lines.some((l) => !whole(l.goals) || !whole(l.assists))) return fail("Goals and assists are whole numbers, 0 to 99.");
    const supabase = await authedClient();
    const { error } = await supabase.rpc("friendly_save_result", {
      p_friendly: input.id,
      p_status: input.status,
      p_home: played ? input.homeScore! : null,
      p_away: played ? input.awayScore! : null,
      p_motm: played ? input.motmPlayerId : null,
      p_lines: lines.map((l) => ({ player_id: l.playerId, team_id: l.teamId, goals: l.goals, assists: l.assists })),
    } as never);
    if (error) return dbFail(error);
    await writeAudit(actor, {
      action: "friendly.result",
      entity: "friendly_matches",
      entityId: input.id,
      after: { status: input.status, home_score: input.homeScore, away_score: input.awayScore, motm: input.motmPlayerId, lines },
    });
    refresh(input.id);
    return ok;
  });
}

/** Removes a friendly and its goals and assists. */
export async function deleteFriendly(id: string): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    if (!id) return fail("Missing friendly.");
    const supabase = await authedClient();
    const { data: before } = await supabase.from("friendly_matches").select("*").eq("id", id).maybeSingle();
    const { error } = await supabase.from("friendly_matches").delete().eq("id", id);
    if (error) return dbFail(error);
    await writeAudit(actor, { action: "friendly.delete", entity: "friendly_matches", entityId: id, before });
    refresh();
    return ok;
  });
}
