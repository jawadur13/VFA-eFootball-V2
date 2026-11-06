"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { buildSeasonCloseReport, closePhrase } from "@/server/admin/season-close";
import { seasonStarted, seasonEnded } from "@/lib/season-window";
import type { Database } from "@/lib/database.types";
import { leagueToday } from "@/lib/league-time";

type AwardInsert = Database["public"]["Tables"]["season_awards"]["Insert"];

/**
 * Close a season (D18) — the one irreversible act in the admin panel.
 *
 * Order matters. Everything that belongs to the season is written while the
 * season is still `active`, because the moment its status becomes `completed`
 * the database lock trigger rejects writes to competitions, matches, legs,
 * stats, gameweeks and overrides. The season row itself goes last.
 *
 * Re-closing after a reopen is deliberately idempotent: awards and snapshots
 * are rebuilt from scratch so the archive reflects the corrections.
 */
export async function closeSeason(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("season.close");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing season id.");

    const { data: season } = await supabase
      .from("seasons")
      .select("id, number, name, status")
      .eq("id", id)
      .maybeSingle();
    if (!season) return fail("Season not found.");
    if (season.status === "completed") return fail(`${season.name} is already closed.`);

    const typed = String(formData.get("confirm") ?? "").trim().toUpperCase();
    if (typed !== closePhrase(season.number))
      return fail(`Type ${closePhrase(season.number)} to confirm.`);

    const report = await buildSeasonCloseReport(season.id);

    // The season's dates come from its Gameweeks, not from the day this button
    // was pressed — see `season-window.ts`. Closing is when the archive record
    // is finalised, so `started_on` is recomputed here too: a season activated
    // late (Season 8 was, by eleven weeks) gets the right date in the end.
    // Today is the fallback for a season closed with nothing played.
    const today = leagueToday();
    const { data: gameweeks } = await supabase
      .from("gameweeks")
      .select("start_date, deadline")
      .eq("season_id", season.id);
    const startedOn = seasonStarted(gameweeks ?? []);
    const endedOn = seasonEnded(gameweeks ?? []) ?? today;

    // --- awards -------------------------------------------------------------
    // Champions and runners-up come from the form: the report proposes, the
    // admin confirms, and a competition may legitimately have neither.
    const awards: AwardInsert[] = [];
    const championByCompetition = new Map<string, string | null>();

    // The picker has no empty value, so "nobody" arrives as this sentinel.
    const team = (field: string) => {
      const value = String(formData.get(field) ?? "").trim();
      return value === "none" ? "" : value;
    };

    for (const competition of report.competitions) {
      const teamName = (teamId: string) =>
        competition.teams.find((t) => t.id === teamId)?.name ?? "—";

      const championId = team(`champion:${competition.id}`);
      const runnerUpId = team(`runner_up:${competition.id}`);

      if (championId && runnerUpId && championId === runnerUpId)
        return fail(`${competition.name}: the champion cannot also be the runner-up.`);

      championByCompetition.set(competition.id, championId || null);

      if (championId)
        awards.push({
          season_id: season.id,
          competition_id: competition.id,
          kind: "champion",
          team_id: championId,
          subject_name: teamName(championId),
        });
      if (runnerUpId)
        awards.push({
          season_id: season.id,
          competition_id: competition.id,
          kind: "runner_up",
          team_id: runnerUpId,
          subject_name: teamName(runnerUpId),
        });

      // Player awards are computed, not typed — ties become joint winners.
      for (const scorer of competition.topScorers)
        awards.push({
          season_id: season.id,
          competition_id: competition.id,
          kind: "top_scorer",
          player_id: scorer.playerId,
          subject_name: scorer.name,
          value: scorer.value,
        });
      for (const assister of competition.topAssisters)
        awards.push({
          season_id: season.id,
          competition_id: competition.id,
          kind: "top_assister",
          player_id: assister.playerId,
          subject_name: assister.name,
          value: assister.value,
        });
    }

    // competition_id null = the combined, season-wide award (D49).
    for (const scorer of report.combinedTopScorers)
      awards.push({
        season_id: season.id,
        competition_id: null,
        kind: "top_scorer",
        player_id: scorer.playerId,
        subject_name: scorer.name,
        value: scorer.value,
      });
    for (const assister of report.combinedTopAssisters)
      awards.push({
        season_id: season.id,
        competition_id: null,
        kind: "top_assister",
        player_id: assister.playerId,
        subject_name: assister.name,
        value: assister.value,
      });

    await supabase.from("season_awards").delete().eq("season_id", season.id);
    if (awards.length > 0) {
      const { error } = await supabase.from("season_awards").insert(awards);
      if (error) return fail(`Awards: ${error.message}`);
    }

    // --- club identity, as it was this season -------------------------------
    const teamIds = [...new Set(report.competitions.flatMap((c) => c.teams.map((t) => t.id)))];
    if (teamIds.length > 0) {
      const { data: teams } = await supabase
        .from("teams")
        .select("id, name, short_name, logo_url, manager_id, managers(name)")
        .in("id", teamIds);

      await supabase.from("season_team_snapshots").delete().eq("season_id", season.id);
      const { error } = await supabase.from("season_team_snapshots").insert(
        (teams ?? []).map((team) => ({
          season_id: season.id,
          team_id: team.id,
          name: team.name,
          short_name: team.short_name,
          logo_url: team.logo_url,
          manager_id: team.manager_id,
          manager_name: team.managers?.name ?? null,
        })),
      );
      if (error) return fail(`Snapshots: ${error.message}`);
    }

    // Squad membership is a live log; closing the season closes whatever is
    // still open, so the archived squad has an end date.
    await supabase
      .from("roster_memberships")
      .update({ left_on: endedOn })
      .eq("season_id", season.id)
      .is("left_on", null);

    // --- the rulebook as it stood -------------------------------------------
    const { data: publication } = await supabase
      .from("rule_publications")
      .select("content")
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // --- competitions, then the season itself -------------------------------
    for (const competition of report.competitions) {
      const { error } = await supabase
        .from("competitions")
        .update({
          status: "completed",
          champion_team_id: championByCompetition.get(competition.id) ?? null,
        })
        .eq("id", competition.id);
      if (error) return fail(`${competition.name}: ${error.message}`);
    }

    const { error: seasonError } = await supabase
      .from("seasons")
      .update({
        status: "completed",
        closed_at: new Date().toISOString(),
        ended_on: endedOn,
        // Only when the Gameweeks can say; never overwrite a real date with a
        // guess for a season that has none.
        ...(startedOn ? { started_on: startedOn } : {}),
        rulebook_snapshot: publication?.content ?? null,
      })
      .eq("id", season.id);
    if (seasonError) return fail(seasonError.message);

    await writeAudit(actor, {
      action: "season.close",
      entity: "seasons",
      entityId: season.id,
      after: {
        ended_on: endedOn,
        awards: awards.length,
        unplayed_matches: report.unplayedTotal,
        champions: [...championByCompetition].filter(([, team]) => team !== null).length,
      },
    });

    expire("seasons", "competitions", "season_awards", "season_team_snapshots", "roster_memberships");
    revalidatePath("/admin/seasons");
    expire("seasons", "competitions", "season_awards", "season_team_snapshots", "roster_memberships");
    revalidatePath("/", "layout");
    return ok;
  });
}

/**
 * Reopen a closed season (D37) — owner only, and never offered to anyone else.
 *
 * The inverse of the close: the archive it wrote is removed, because closing
 * again rebuilds it from the corrected data. Memberships closed *by* the close
 * are reopened by matching the season's end date; a player genuinely released
 * on that same day would be reopened too, which the dialog says out loud.
 */
export async function reopenSeason(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("season.reopen");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing season id.");

    const { data: season } = await supabase
      .from("seasons")
      .select("id, name, status, ended_on")
      .eq("id", id)
      .maybeSingle();
    if (!season) return fail("Season not found.");
    if (season.status !== "completed") return fail(`${season.name} is not closed.`);

    const typed = String(formData.get("confirm") ?? "").trim();
    if (typed.toLowerCase() !== season.name.toLowerCase())
      return fail(`Type ${season.name} to confirm.`);

    const { data: active } = await supabase
      .from("seasons")
      .select("name")
      .eq("status", "active")
      .maybeSingle();
    if (active)
      return fail(`${active.name} is running. Only one season can be active at a time.`);

    // The season row first: until its status changes, the lock rejects every
    // write to the competitions below it.
    const { error } = await supabase
      .from("seasons")
      .update({ status: "active", closed_at: null, ended_on: null, rulebook_snapshot: null })
      .eq("id", season.id);
    if (error) return fail(error.message);

    await supabase
      .from("competitions")
      .update({ status: "active" })
      .eq("season_id", season.id)
      .eq("status", "completed");

    await supabase.from("season_awards").delete().eq("season_id", season.id);
    await supabase.from("season_team_snapshots").delete().eq("season_id", season.id);

    if (season.ended_on) {
      await supabase
        .from("roster_memberships")
        .update({ left_on: null })
        .eq("season_id", season.id)
        .eq("left_on", season.ended_on);
    }

    await writeAudit(actor, {
      action: "season.reopen",
      entity: "seasons",
      entityId: season.id,
      before: { status: "completed", ended_on: season.ended_on },
      after: { status: "active" },
    });

    expire("seasons", "competitions", "season_awards", "season_team_snapshots", "roster_memberships");
    revalidatePath("/admin/seasons");
    expire("seasons", "competitions", "season_awards", "season_team_snapshots", "roster_memberships");
    revalidatePath("/", "layout");
    return ok;
  });
}
