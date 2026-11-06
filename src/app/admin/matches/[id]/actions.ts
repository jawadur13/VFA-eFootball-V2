"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { bothLegsPlayed, needsSupermatch, supermatchDefaults } from "@/lib/tie";
import { validateKnockoutResult } from "@/lib/knockout-result";
import { checkPlayerStat } from "@/lib/player-stat";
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
  expire("matches", "player_match_stats");
  revalidatePath(`/admin/matches/${id}`);
  expire("matches", "player_match_stats");
  revalidatePath("/results");
  expire("matches", "player_match_stats");
  revalidatePath("/standings");
  expire("matches", "player_match_stats");
  revalidatePath("/");
}

/**
 * Save a result.
 *
 * For a two-legged tie the score is NOT taken from this form — the database
 * derives it from the legs, so the aggregate can never disagree with them
 * (defect B1). Winner, away goals, penalties and bracket progression all follow
 * from the trigger.
 *
 * Since 0025 the legs are ordinary matches with pages of their own, so a tie is
 * saved here only to move its status; its scores come from those two pages.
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
      .select(
        "id, is_two_legged, status, home_score, away_score, tie_id, leg, decider_match_id, penalty_winner_team_id, stages(type)",
      )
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
      // A tie is settled by two played legs, not one (0036). The engine would
      // leave the winner empty anyway; this says why instead of saving a
      // "played" tie that nobody has won.
      const { data: legs, error: legsError } = await supabase
        .from("matches")
        .select("status, home_score, away_score")
        .eq("tie_id", id);
      if (legsError) {
        return fail("Could not read this tie's legs. Try again.");
      }
      if (!bothLegsPlayed(legs ?? [])) {
        return fail("Both legs must be played before the tie is settled.");
      }
    }

    // Penalties that make sense, and no knockout left level with nobody
    // through (DOM-7). A tie's score is its aggregate, read from the row.
    const invalid = validateKnockoutResult({
      stageType: match.stages?.type ?? null,
      isTwoLegged: match.is_two_legged,
      tieId: match.tie_id,
      leg: match.leg,
      deciderMatchId: match.decider_match_id,
      status,
      homeScore: match.is_two_legged ? match.home_score : (update.home_score ?? null),
      awayScore: match.is_two_legged ? match.away_score : (update.away_score ?? null),
      penalties,
      homePens: update.home_pens ?? null,
      awayPens: update.away_pens ?? null,
      penaltyWinnerTeamId: match.penalty_winner_team_id,
    });
    if (invalid) return fail(invalid);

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

/**
 * Record a player's goals and assists.
 *
 * Validated server-side, not just in the picker (defect B5): the player must
 * belong to one of the two clubs in this match, and the stat is filed against
 * the match's own competition. Statistics feed the leaderboards, so a wrong row
 * here is a wrong published table.
 */
/**
 * The club a player played for in this match — home, away or neither — by the
 * squads as they were in its Gameweek (`club_at_match`, migration 0038). The
 * database applies the same rule again on write; asking first lets the
 * message name the player.
 */
async function clubAtMatch(
  supabase: Awaited<ReturnType<typeof authedClient>>,
  playerId: string,
  matchId: string,
): Promise<{ teamId: string | null } | { error: string }> {
  const { data, error } = await supabase.rpc("club_at_match", {
    p_player: playerId,
    p_match: matchId,
  });
  if (error) return { error: "Could not check that player's club. Try again." };
  return { teamId: data ?? null };
}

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
        .select("id, name")
        .eq("id", playerId)
        .maybeSingle();
      if (!player) return fail("Player not found.");

      const club = await clubAtMatch(supabase, playerId, matchId);
      if ("error" in club) return fail(club.error);
      if (!club.teamId) {
        return fail(`${player.name} did not play for either club in this match.`);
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
      .select("id, competition_id, home_team_id, away_team_id, status, home_score, away_score")
      .eq("id", matchId)
      .maybeSingle();
    if (!match) return fail("Match not found.");

    const { data: player } = await supabase
      .from("players")
      .select("id, name")
      .eq("id", playerId)
      .maybeSingle();
    if (!player) return fail("Player not found.");

    // The club they played for in this match, not the one they are at now: a
    // goal scored before a transfer belongs to the old club.
    const club = await clubAtMatch(supabase, playerId, matchId);
    if ("error" in club) return fail(club.error);
    if (!club.teamId) {
      return fail(`${player.name} did not play for either club in this match.`);
    }

    const goals = parseScore(formData.get("goals")) ?? 0;
    const assists = parseScore(formData.get("assists")) ?? 0;

    // Zero on both counts means "no contribution" — keep the table clean. Taking
    // a stat away is allowed whatever the match status, and it is audited.
    if (goals === 0 && assists === 0) {
      const { data: existing } = await supabase
        .from("player_match_stats")
        .select("goals, assists")
        .eq("match_id", matchId)
        .eq("player_id", playerId)
        .maybeSingle();
      const { error } = await supabase
        .from("player_match_stats")
        .delete()
        .eq("match_id", matchId)
        .eq("player_id", playerId);
      if (error) return fail(error.message);
      if (existing) {
        await writeAudit(actor, {
          action: "match.player_stat.delete",
          entity: "player_match_stats",
          entityId: matchId,
          before: { player: player.name, goals: existing.goals, assists: existing.assists },
        });
      }
      revalidateMatch(matchId);
      return ok;
    }

    // What the club's other players already have, so the total cannot pass the score.
    const { data: others, error: othersError } = await supabase
      .from("player_match_stats")
      .select("goals")
      .eq("match_id", matchId)
      .eq("team_id", club.teamId)
      .neq("player_id", playerId);
    if (othersError) return fail("Could not read the other scorers. Try again.");
    const refusal = checkPlayerStat({
      status: match.status,
      homeTeamId: match.home_team_id,
      awayTeamId: match.away_team_id,
      homeScore: match.home_score,
      awayScore: match.away_score,
      clubTeamId: club.teamId,
      goals,
      clubGoalsFromOthers: (others ?? []).reduce((sum, row) => sum + row.goals, 0),
    });
    if (refusal) return fail(refusal);

    const { error } = await supabase.from("player_match_stats").upsert(
      {
        match_id: matchId,
        competition_id: match.competition_id,
        team_id: club.teamId,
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
    expire("matches", "player_match_stats");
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
    expire("matches", "player_match_stats");
    revalidatePath("/schedule");
    expire("matches", "player_match_stats");
    revalidatePath("/fixtures");
    return ok;
  });
}

/**
 * The supermatch for a level tie: create it and link it in one go.
 *
 * Season 8's rule for a tie level after two legs was not away goals and not
 * penalties — the two clubs played a third match. It is a real match: its own
 * Gameweek, its own score, counted in both clubs' records. The only thing that
 * marks it is `decider_match_id` on the tie, and the resolve trigger reads that
 * ahead of every other rule.
 *
 * **One action rather than two** because the link is the part that gets
 * forgotten. The column has existed since 0023 and nothing outside the Season 8
 * importer ever wrote it, which is exactly what happens when creating a match
 * and naming it as the decider are separate jobs.
 *
 * **And not a trigger**, which was the other option and is worse in both
 * directions. Create-on-level and a typo in leg 2 conjures a fixture the public
 * can see; delete-on-not-level and correcting that same typo destroys a
 * supermatch that was played, with its score, its man of the match and its
 * goalscorers. Losing records to a trigger over a mistyped digit is not a
 * trade worth making. An admin says when.
 */
export async function addSupermatch(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const supabase = await authedClient();

    const tieId = String(formData.get("tie_id") ?? "");
    if (!tieId) return fail("Missing tie id.");

    const { data: tie } = await supabase
      .from("matches")
      .select(
        "id, competition_id, stage_id, round_id, group_id, is_two_legged, home_score, away_score, winner_team_id, decider_match_id",
      )
      .eq("id", tieId)
      .maybeSingle();
    if (!tie) return fail("Tie not found.");
    if (!tie.is_two_legged) return fail("Only a two-legged tie has a supermatch.");

    const { data: legs } = await supabase
      .from("matches")
      .select("leg, status, home_team_id, away_team_id, gameweek_id, home_score, away_score")
      .eq("tie_id", tieId)
      .order("leg");

    // Played legs only, the same as the engine's aggregate (0036): a live
    // leg's running score is not a result.
    const scored = (legs ?? []).filter(
      (l) => l.status === "played" && l.home_score !== null && l.away_score !== null,
    );

    /*
      The same question the page asked before it showed the button, asked again
      here. A form can be submitted from a page that has gone stale — somebody
      else may have corrected leg 2 in the meantime — and the answer that counts
      is the one from the row, not the one from the render.
    */
    if (
      !needsSupermatch({
        homeScore: tie.home_score,
        awayScore: tie.away_score,
        winnerTeamId: tie.winner_team_id,
        deciderMatchId: tie.decider_match_id,
        legsScored: scored.length,
      })
    ) {
      if (tie.decider_match_id) return fail("This tie already has a supermatch.");
      if (scored.length < 2) return fail("Enter both legs before adding a supermatch.");
      return fail("This tie is not level — nothing to settle.");
    }

    const venue = supermatchDefaults(
      (legs ?? []).map((l) => ({
        leg: l.leg,
        homeTeamId: l.home_team_id,
        awayTeamId: l.away_team_id,
        gameweekId: l.gameweek_id,
      })),
    );
    if (!venue) return fail("This tie has no second leg to play the supermatch after.");

    const { data: created, error } = await supabase
      .from("matches")
      .insert({
        competition_id: tie.competition_id,
        stage_id: tie.stage_id,
        round_id: tie.round_id,
        group_id: tie.group_id,
        home_team_id: venue.homeTeamId,
        away_team_id: venue.awayTeamId,
        gameweek_id: venue.gameweekId,
        status: "scheduled",
      })
      .select("id")
      .single();
    if (error) return fail(error.message);

    /*
      And the link, which is the whole point of doing this in one action.

      Writing it re-fires the tie's resolve trigger, so the moment the
      supermatch has a winner the tie takes it and the bracket advances — no
      second save on the tie.
    */
    const { error: linkError } = await supabase
      .from("matches")
      .update({ decider_match_id: created.id })
      .eq("id", tieId);
    if (linkError) {
      return fail(
        `The match was created, but it is not linked to the tie: ${linkError.message}`,
      );
    }

    await writeAudit(actor, {
      action: "match.supermatch.add",
      entity: "matches",
      entityId: tieId,
      after: { supermatch: created.id, aggregate: `${tie.home_score}-${tie.away_score}` },
    });

    revalidateMatch(tieId);
    revalidateMatch(created.id);
    return ok;
  });
}
