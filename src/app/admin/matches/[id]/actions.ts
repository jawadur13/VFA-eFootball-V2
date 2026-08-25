"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import type { Database } from "@/lib/database.types";

type MatchStatus = Database["public"]["Enums"]["match_status"];
const STATUSES: MatchStatus[] = ["scheduled", "live", "played", "postponed", "bye"];

function parseScore(value: FormDataEntryValue | null): number | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

function revalidateMatch(id: string) {
  expire("matches", "match_legs", "player_match_stats");
  revalidatePath(`/admin/matches/${id}`);
  expire("matches", "match_legs", "player_match_stats");
  revalidatePath("/results");
  expire("matches", "match_legs", "player_match_stats");
  revalidatePath("/standings");
  expire("matches", "match_legs", "player_match_stats");
  revalidatePath("/");
}

/**
 * Save a result.
 *
 * For a two-legged tie the score is NOT taken from this form — the database
 * derives it from the legs, so the aggregate can never disagree with them
 * (defect B1). Winner, away goals, penalties and bracket progression all follow
 * from the trigger.
 */
export async function saveResult(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("results.enter");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing match id.");

    const status = String(formData.get("status") ?? "") as MatchStatus;
    if (!STATUSES.includes(status)) return fail("Choose a valid status.");

    const { data: match } = await supabase
      .from("matches")
      .select("id, is_two_legged, status, home_score, away_score")
      .eq("id", id)
      .maybeSingle();
    if (!match) return fail("Match not found.");

    const penalties = formData.get("penalties") === "on";
    const update: Database["public"]["Tables"]["matches"]["Update"] = {
      status,
      extra_time: formData.get("extra_time") === "on",
      penalties,
      home_pens: penalties ? parseScore(formData.get("home_pens")) : null,
      away_pens: penalties ? parseScore(formData.get("away_pens")) : null,
    };

    if (!match.is_two_legged) {
      const homeScore = parseScore(formData.get("home_score"));
      const awayScore = parseScore(formData.get("away_score"));
      if (status === "played" && (homeScore === null || awayScore === null)) {
        return fail("Enter both scores to mark this match as played.");
      }
      update.home_score = homeScore;
      update.away_score = awayScore;
    } else if (status === "played") {
      const { count } = await supabase
        .from("match_legs")
        .select("id", { count: "exact", head: true })
        .eq("match_id", id)
        .not("home_score", "is", null);
      if ((count ?? 0) === 0) {
        return fail("Enter at least one leg before marking this tie as played.");
      }
    }

    const { error } = await supabase.from("matches").update(update).eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "match.result.save",
      entity: "matches",
      entityId: id,
      before: { status: match.status, home: match.home_score, away: match.away_score },
      after: { status, home: update.home_score, away: update.away_score },
    });
    revalidateMatch(id);
    return ok;
  });
}

/** One leg of a two-legged tie. Saving re-resolves the parent automatically. */
export async function saveLeg(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("results.enter");
    const supabase = await authedClient();

    const matchId = String(formData.get("match_id") ?? "");
    const leg = Number(formData.get("leg") ?? 0);
    const homeTeamId = String(formData.get("home_team_id") ?? "");
    const awayTeamId = String(formData.get("away_team_id") ?? "");
    if (!matchId || !leg || !homeTeamId || !awayTeamId)
      return fail("Missing leg information.");

    const homeScore = parseScore(formData.get("home_score"));
    const awayScore = parseScore(formData.get("away_score"));

    const { error } = await supabase.from("match_legs").upsert(
      {
        match_id: matchId,
        leg,
        home_team_id: homeTeamId,
        away_team_id: awayTeamId,
        home_score: homeScore,
        away_score: awayScore,
        played_at:
          homeScore !== null && awayScore !== null ? new Date().toISOString() : null,
      },
      { onConflict: "match_id,leg" },
    );
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "match.leg.save",
      entity: "match_legs",
      entityId: matchId,
      after: { leg, home: homeScore, away: awayScore },
    });
    revalidateMatch(matchId);
    return ok;
  });
}

/**
 * Record a player's goals and assists.
 *
 * Validated server-side, not just in the picker (defect B5): the player must
 * belong to one of the two clubs in this match, and the stat is filed against
 * the match's own competition. Statistics feed the leaderboards, so a wrong row
 * here is a wrong published table.
 */
/**
 * Man of the match.
 *
 * An empty selection clears it, which is the only way to take one back — the
 * database also clears it whenever a match stops being played, so a reverted
 * result cannot leave an award standing over a fixture that did not happen.
 *
 * The club check is repeated here even though a trigger enforces it, because
 * the trigger's message is for a developer and this one names the player.
 */
export async function saveMotm(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("results.enter");
    const supabase = await authedClient();

    const matchId = String(formData.get("match_id") ?? "");
    if (!matchId) return fail("Missing match id.");

    const playerId = String(formData.get("player_id") ?? "").trim();

    const { data: match } = await supabase
      .from("matches")
      .select("id, status, home_team_id, away_team_id, motm_player_id")
      .eq("id", matchId)
      .maybeSingle();
    if (!match) return fail("Match not found.");

    if (playerId && match.status !== "played") {
      return fail("A man of the match belongs to a played match.");
    }

    if (playerId) {
      const { data: player } = await supabase
        .from("players")
        .select("id, name, team_id")
        .eq("id", playerId)
        .maybeSingle();
      if (!player) return fail("Player not found.");

      if (
        !player.team_id ||
        (player.team_id !== match.home_team_id && player.team_id !== match.away_team_id)
      ) {
        return fail(`${player.name} does not play for either club in this match.`);
      }
    }

    const { error } = await supabase
      .from("matches")
      .update({ motm_player_id: playerId || null })
      .eq("id", matchId);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "match.motm.save",
      entity: "matches",
      entityId: matchId,
      before: { motm_player_id: match.motm_player_id },
      after: { motm_player_id: playerId || null },
    });

    revalidateMatch(matchId);
    return ok;
  });
}

export async function savePlayerStat(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("results.enter");
    const supabase = await authedClient();

    const matchId = String(formData.get("match_id") ?? "");
    const playerId = String(formData.get("player_id") ?? "");
    if (!matchId || !playerId) return fail("Choose a player.");

    const { data: match } = await supabase
      .from("matches")
      .select("id, competition_id, home_team_id, away_team_id, status")
      .eq("id", matchId)
      .maybeSingle();
    if (!match) return fail("Match not found.");

    const { data: player } = await supabase
      .from("players")
      .select("id, name, team_id")
      .eq("id", playerId)
      .maybeSingle();
    if (!player) return fail("Player not found.");

    if (
      !player.team_id ||
      (player.team_id !== match.home_team_id && player.team_id !== match.away_team_id)
    ) {
      return fail(`${player.name} does not play for either club in this match.`);
    }

    const goals = parseScore(formData.get("goals")) ?? 0;
    const assists = parseScore(formData.get("assists")) ?? 0;

    // Zero on both counts means "no contribution" — keep the table clean.
    if (goals === 0 && assists === 0) {
      const { error } = await supabase
        .from("player_match_stats")
        .delete()
        .eq("match_id", matchId)
        .eq("player_id", playerId);
      if (error) return fail(error.message);
      revalidateMatch(matchId);
      return ok;
    }

    const { error } = await supabase.from("player_match_stats").upsert(
      {
        match_id: matchId,
        competition_id: match.competition_id,
        team_id: player.team_id,
        player_id: playerId,
        goals,
        assists,
      },
      { onConflict: "match_id,player_id" },
    );
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "match.player_stat.save",
      entity: "player_match_stats",
      entityId: matchId,
      after: { player: player.name, goals, assists },
    });
    revalidateMatch(matchId);
    expire("matches", "match_legs", "player_match_stats");
    revalidatePath("/stats");
    return ok;
  });
}

/** Assign or clear this match's Gameweek. Needs its own capability. */
export async function assignGameweek(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("gameweeks.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const raw = String(formData.get("gameweek_id") ?? "");
    const gameweekId = raw && raw !== "__none__" ? raw : null;
    if (!id) return fail("Missing match id.");

    const { error } = await supabase
      .from("matches")
      .update({ gameweek_id: gameweekId })
      .eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "match.gameweek.assign",
      entity: "matches",
      entityId: id,
      after: { gameweek_id: gameweekId },
    });
    revalidateMatch(id);
    expire("matches", "match_legs", "player_match_stats");
    revalidatePath("/schedule");
    expire("matches", "match_legs", "player_match_stats");
    revalidatePath("/fixtures");
    return ok;
  });
}
