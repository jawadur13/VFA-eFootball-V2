"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import type { Database } from "@/lib/database.types";

export type ActionResult = { error: string | null };

const ok: ActionResult = { error: null };
function fail(message: string): ActionResult {
  return { error: message };
}

type MatchStatus = Database["public"]["Enums"]["match_status"];
const STATUSES: MatchStatus[] = [
  "scheduled",
  "live",
  "played",
  "postponed",
  "bye",
];

function parseIntOrNull(value: FormDataEntryValue | null): number | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

// ---------------------------------------------------------------------------
// Single-match result (score, ET, penalties, status). Winner + standings are
// derived by DB triggers; we only persist the entered numbers.
// ---------------------------------------------------------------------------
export async function saveResult(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const id = String(formData.get("id") ?? "");
  if (!id) return fail("Missing match id.");

  const status = String(formData.get("status") ?? "") as MatchStatus;
  if (!STATUSES.includes(status)) return fail("Invalid status.");

  const homeScore = parseIntOrNull(formData.get("home_score"));
  const awayScore = parseIntOrNull(formData.get("away_score"));
  const extraTime = formData.get("extra_time") === "on";
  const penalties = formData.get("penalties") === "on";
  const homePens = penalties ? parseIntOrNull(formData.get("home_pens")) : null;
  const awayPens = penalties ? parseIntOrNull(formData.get("away_pens")) : null;

  if (status === "played" && (homeScore === null || awayScore === null))
    return fail("Enter both scores to mark a match as played.");

  const { error } = await supabase
    .from("matches")
    .update({
      status,
      home_score: homeScore,
      away_score: awayScore,
      extra_time: extraTime,
      penalties,
      home_pens: homePens,
      away_pens: awayPens,
    })
    .eq("id", id);

  if (error) return fail(error.message);
  revalidatePath(`/admin/matches/${id}`);
  return ok;
}

// ---------------------------------------------------------------------------
// Two-legged leg result. Upsert by (match_id, leg); triggers re-resolve parent.
// ---------------------------------------------------------------------------
export async function saveLeg(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const matchId = String(formData.get("match_id") ?? "");
  const leg = Number(formData.get("leg") ?? 0);
  const homeTeamId = String(formData.get("home_team_id") ?? "");
  const awayTeamId = String(formData.get("away_team_id") ?? "");
  if (!matchId || !leg || !homeTeamId || !awayTeamId)
    return fail("Missing leg information.");

  const homeScore = parseIntOrNull(formData.get("home_score"));
  const awayScore = parseIntOrNull(formData.get("away_score"));

  const { error } = await supabase
    .from("match_legs")
    .upsert(
      {
        match_id: matchId,
        leg,
        home_team_id: homeTeamId,
        away_team_id: awayTeamId,
        home_score: homeScore,
        away_score: awayScore,
        played_at:
          homeScore !== null && awayScore !== null
            ? new Date().toISOString()
            : null,
      },
      { onConflict: "match_id,leg" },
    );

  if (error) return fail(error.message);
  revalidatePath(`/admin/matches/${matchId}`);
  return ok;
}

// ---------------------------------------------------------------------------
// Player goal/assist entry for a played match. Upsert by (match_id, player_id).
// ---------------------------------------------------------------------------
export async function savePlayerStat(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const matchId = String(formData.get("match_id") ?? "");
  const competitionId = String(formData.get("competition_id") ?? "");
  const teamId = String(formData.get("team_id") ?? "");
  const playerId = String(formData.get("player_id") ?? "");
  if (!matchId || !competitionId || !teamId || !playerId)
    return fail("Player and team are required.");

  const goals = parseIntOrNull(formData.get("goals")) ?? 0;
  const assists = parseIntOrNull(formData.get("assists")) ?? 0;

  // Remove the row entirely when both are zero (keeps stats table lean).
  if (goals === 0 && assists === 0) {
    const { error } = await supabase
      .from("player_match_stats")
      .delete()
      .eq("match_id", matchId)
      .eq("player_id", playerId);
    if (error) return fail(error.message);
    revalidatePath(`/admin/matches/${matchId}`);
    return ok;
  }

  const { error } = await supabase.from("player_match_stats").upsert(
    {
      match_id: matchId,
      competition_id: competitionId,
      team_id: teamId,
      player_id: playerId,
      goals,
      assists,
    },
    { onConflict: "match_id,player_id" },
  );

  if (error) return fail(error.message);
  revalidatePath(`/admin/matches/${matchId}`);
  return ok;
}

// ---------------------------------------------------------------------------
// Assign / reassign a match to a competition week.
// ---------------------------------------------------------------------------
export async function assignWeek(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const id = String(formData.get("id") ?? "");
  const weekRaw = String(formData.get("week_id") ?? "");
  const weekId = weekRaw && weekRaw !== "__none__" ? weekRaw : null;
  if (!id) return fail("Missing match id.");

  const { error } = await supabase
    .from("matches")
    .update({ week_id: weekId })
    .eq("id", id);
  if (error) return fail(error.message);
  revalidatePath(`/admin/matches/${id}`);
  return ok;
}
