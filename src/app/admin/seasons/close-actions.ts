"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { buildSeasonCloseReport, closePhrase } from "@/server/admin/season-close";
import { seasonStarted, seasonEnded } from "@/lib/season-window";
import type { Json } from "@/lib/database.types";

/**
 * The shape `close_season` takes (migration 0042). The database names the
 * clubs and players itself; the caller sends ids and totals only.
 */
type ClosePayload = {
  started_on: string | null;
  ended_on: string | null;
  competitions: {
    id: string;
    champion_team_id: string | null;
    runner_up_team_id: string | null;
  }[];
  player_awards: {
    competition_id: string | null;
    kind: "top_scorer" | "top_assister";
    player_id: string;
    value: number;
  }[];
};

/**
 * A message the function raised on purpose is a plain sentence and is shown
 * as it is; anything else is Postgres talking and is not.
 */
function rpcMessage(error: { code?: string; message: string }, fallback: string): string {
  return error.code === "P0001" ? error.message : fallback;
}

/** The RPC's summary, folded into the audit row when it is an object. */
function summaryOf(data: unknown): Record<string, unknown> {
  return data && typeof data === "object" && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : {};
}

/**
 * Close a season (D18) — the one irreversible act in the admin panel.
 *
 * One call to `close_season`, which writes the awards, the club snapshots, the
 * squad closes, the competitions and the season row in a single transaction
 * (audit DATA-7): it all happens, or none of it does. The function checks the
 * capability again, and refuses a champion or runner-up who did not take part.
 * The season row goes last inside it, so the closed-season lock never has to
 * be bypassed.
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
    // With nothing played, the database dates the end today (Dhaka).
    const { data: gameweeks, error: gameweekError } = await supabase
      .from("gameweeks")
      .select("start_date, deadline")
      .eq("season_id", season.id);
    if (gameweekError)
      return fail("The season's Gameweeks could not be read. Nothing was changed.");

    // The picker has no empty value, so "nobody" arrives as this sentinel.
    const team = (field: string): string | null => {
      const value = String(formData.get(field) ?? "").trim();
      return value === "none" || value === "" ? null : value;
    };

    const payload: ClosePayload = {
      started_on: seasonStarted(gameweeks ?? []),
      ended_on: seasonEnded(gameweeks ?? []),
      competitions: [],
      player_awards: [],
    };

    for (const competition of report.competitions) {
      // Champions and runners-up come from the form: the report proposes, the
      // admin confirms, and a competition may legitimately have neither.
      const championId = team(`champion:${competition.id}`);
      const runnerUpId = team(`runner_up:${competition.id}`);
      if (championId && championId === runnerUpId)
        return fail(`${competition.name}: the champion cannot also be the runner-up.`);

      payload.competitions.push({
        id: competition.id,
        champion_team_id: championId,
        runner_up_team_id: runnerUpId,
      });

      // Player awards are computed, not typed — ties become joint winners.
      for (const scorer of competition.topScorers)
        payload.player_awards.push({
          competition_id: competition.id,
          kind: "top_scorer",
          player_id: scorer.playerId,
          value: scorer.value,
        });
      for (const assister of competition.topAssisters)
        payload.player_awards.push({
          competition_id: competition.id,
          kind: "top_assister",
          player_id: assister.playerId,
          value: assister.value,
        });
    }

    // competition_id null = the combined, season-wide award (D49).
    for (const scorer of report.combinedTopScorers)
      payload.player_awards.push({
        competition_id: null,
        kind: "top_scorer",
        player_id: scorer.playerId,
        value: scorer.value,
      });
    for (const assister of report.combinedTopAssisters)
      payload.player_awards.push({
        competition_id: null,
        kind: "top_assister",
        player_id: assister.playerId,
        value: assister.value,
      });

    const { data: summary, error } = await supabase.rpc("close_season", {
      p_season: season.id,
      p_payload: payload as unknown as Json,
    });
    if (error)
      return fail(rpcMessage(error, "The season could not be closed. Nothing was changed."));

    await writeAudit(actor, {
      action: "season.close",
      entity: "seasons",
      entityId: season.id,
      after: {
        ...summaryOf(summary),
        unplayed_matches: report.unplayedTotal,
        champions: payload.competitions.filter((c) => c.champion_team_id !== null).length,
      },
    });

    expire("seasons", "competitions", "season_awards", "season_team_snapshots", "roster_memberships");
    revalidatePath("/admin/seasons");
    revalidatePath("/", "layout");
    return ok;
  });
}

/**
 * Reopen a closed season (D37) — owner only, and never offered to anyone else.
 *
 * One call to `reopen_season`, the inverse of the close in one transaction:
 * the archive it wrote is removed, because closing again rebuilds it from the
 * corrected data, and only the squad memberships the close itself ended are
 * reopened — a player genuinely released on the last day stays released.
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

    const { data: summary, error } = await supabase.rpc("reopen_season", {
      p_season: season.id,
    });
    if (error)
      return fail(rpcMessage(error, "The season could not be reopened. Nothing was changed."));

    await writeAudit(actor, {
      action: "season.reopen",
      entity: "seasons",
      entityId: season.id,
      before: { status: "completed", ended_on: season.ended_on },
      after: { status: "active", ...summaryOf(summary) },
    });

    expire("seasons", "competitions", "season_awards", "season_team_snapshots", "roster_memberships");
    revalidatePath("/admin/seasons");
    revalidatePath("/", "layout");
    return ok;
  });
}
