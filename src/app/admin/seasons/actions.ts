"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import {
  guarded,
  ok,
  fail,
  isUniqueViolation,
  type ActionResult,
} from "@/server/admin/shared";
import { leagueToday } from "@/lib/league-time";
import { seasonStarted } from "@/lib/season-window";

export type SeasonExport = {
  season: { number: number; name: string; slug: string };
  exported_at: string;
  version: number;
  tables: Record<string, unknown[]>;
};

/**
 * Download a season as JSON (D12 — the export survives the archive rework).
 *
 * Generated on demand and streamed straight to the admin, never written to
 * Storage, so no copy of the full dataset is left lying around (docs/12 §6).
 */
export async function exportSeason(
  seasonId: string,
): Promise<{ error: string; data: null } | { error: null; data: SeasonExport }> {
  try {
    const actor = await requireCapability("season.manage");
    const supabase = await authedClient();

    const { data: season } = await supabase
      .from("seasons")
      .select("id, number, name, slug")
      .eq("id", seasonId)
      .maybeSingle();
    if (!season) return { error: "Season not found.", data: null };

    const { data: competitions } = await supabase
      .from("competitions")
      .select("*")
      .eq("season_id", season.id);
    const competitionIds = (competitions ?? []).map((c) => c.id);

    const { data: stages } = await supabase
      .from("stages")
      .select("*")
      .in(
        "competition_id",
        competitionIds.length > 0
          ? competitionIds
          : ["00000000-0000-0000-0000-000000000000"],
      );
    const stageIds = (stages ?? []).map((s) => s.id);

    const empty = ["00000000-0000-0000-0000-000000000000"];
    const scoped = (ids: string[]) => (ids.length > 0 ? ids : empty);

    const [
      groups,
      rounds,
      matches,
      standings,
      gameweeks,
      competitionTeams,
      playerStats,
      rosters,
      snapshots,
      awards,
    ] = await Promise.all([
      supabase.from("groups").select("*").in("stage_id", scoped(stageIds)),
      supabase.from("rounds").select("*").in("stage_id", scoped(stageIds)),
      supabase.from("matches").select("*").in("competition_id", scoped(competitionIds)),
      supabase.from("standings").select("*").in("stage_id", scoped(stageIds)),
      supabase.from("gameweeks").select("*").eq("season_id", season.id),
      supabase
        .from("competition_teams")
        .select("*")
        .in("competition_id", scoped(competitionIds)),
      supabase
        .from("player_match_stats")
        .select("*")
        .in("competition_id", scoped(competitionIds)),
      supabase.from("roster_memberships").select("*").eq("season_id", season.id),
      supabase.from("season_team_snapshots").select("*").eq("season_id", season.id),
      supabase.from("season_awards").select("*").eq("season_id", season.id),
    ]);

    /*
      Player of the week and player of the tournament.

      `player_awards` has no `season_id` — it hangs off a Gameweek or a
      competition — so it is scoped through both and read after them. Two
      queries rather than one `or()`, because building that filter means
      escaping a list of ids into a string, and this project has been caught
      by that before.

      Without this the export silently loses every award, and the export is
      what the archive documentation calls the backup.
    */
    const gameweekIds = (gameweeks.data ?? []).map((g) => g.id);
    const [weekAwards, tournamentAwards] = await Promise.all([
      supabase.from("player_awards").select("*").in("gameweek_id", scoped(gameweekIds)),
      supabase
        .from("player_awards")
        .select("*")
        .in("competition_id", scoped(competitionIds)),
    ]);

    // Clubs, players and managers carry across seasons, but the export is only
    // readable with them, so they travel along for context.
    const [teams, players, managers] = await Promise.all([
      supabase.from("teams").select("*"),
      supabase.from("players").select("*"),
      supabase.from("managers").select("*"),
    ]);

    await writeAudit(actor, {
      action: "season.export",
      entity: "seasons",
      entityId: season.id,
    });

    return {
      error: null,
      data: {
        season: { number: season.number, name: season.name, slug: season.slug },
        exported_at: new Date().toISOString(),
        // 3 added `player_awards`, which arrived with the awards in migration
        // 0017 and would otherwise have been missing from every export.
        //
        // 4 dropped `match_legs`. Migration 0025 made every leg an ordinary
        // match, so the legs are already inside `matches` — carrying the table
        // as well would have exported each leg twice.
        version: 4,
        tables: {
          competitions: competitions ?? [],
          competition_teams: competitionTeams.data ?? [],
          stages: stages ?? [],
          groups: groups.data ?? [],
          rounds: rounds.data ?? [],
          gameweeks: gameweeks.data ?? [],
          matches: matches.data ?? [],
          player_match_stats: playerStats.data ?? [],
          standings: standings.data ?? [],
          roster_memberships: rosters.data ?? [],
          season_team_snapshots: snapshots.data ?? [],
          season_awards: awards.data ?? [],
          player_awards: [...(weekAwards.data ?? []), ...(tournamentAwards.data ?? [])],
          teams: teams.data ?? [],
          players: players.data ?? [],
          managers: managers.data ?? [],
        },
      },
    };
  } catch (error) {
    // requireCapability redirects an expired session to /login; that must
    // travel on rather than come back as text.
    unstable_rethrow(error);
    return {
      error:
        error instanceof Error && /permission/i.test(error.message)
          ? error.message
          : "The export failed. Try again.",
      data: null,
    };
  }
}

export async function createSeason(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("season.manage");
    const supabase = await authedClient();

    const number = Number(formData.get("number") ?? 0);
    if (!Number.isInteger(number) || number < 1)
      return fail("Season number must be a positive whole number.");

    const padded = String(number).padStart(2, "0");
    const name = String(formData.get("name") ?? "").trim() || `Season ${padded}`;
    const slug = `season-${padded}`;

    const { data, error } = await supabase
      .from("seasons")
      .insert({ number, name, slug, status: "upcoming" })
      .select("id")
      .single();

    if (error) {
      return fail(
        isUniqueViolation(error) ? `Season ${padded} already exists.` : error.message,
      );
    }

    // The four competitions always exist; a season may simply run fewer (D50).
    const { error: compError } = await supabase.from("competitions").insert([
      {
        season_id: data.id,
        code: "VPL" as const,
        name: "VFA Premier League",
        slug: "vfa-premier-league",
        format: "round_robin" as const,
        config: { away_goals: false, two_legged_ko: false },
      },
      {
        season_id: data.id,
        code: "VCL" as const,
        name: "VFA Champions League",
        slug: "vfa-champions-league",
        format: "swiss_ko" as const,
        config: { away_goals: false, two_legged_ko: true },
      },
      {
        season_id: data.id,
        code: "VCC" as const,
        name: "VFA Crown Cup",
        slug: "vfa-crown-cup",
        format: "knockout" as const,
        config: { away_goals: false, two_legged_ko: false },
      },
      {
        season_id: data.id,
        code: "VSS" as const,
        name: "VFA Super Shield",
        slug: "vfa-super-shield",
        format: "knockout" as const,
        config: { away_goals: false, two_legged_ko: false },
      },
    ]);
    if (compError) return fail(compError.message);

    await writeAudit(actor, {
      action: "season.create",
      entity: "seasons",
      entityId: data.id,
      after: { number, name },
    });
    expire("seasons");
    revalidatePath("/admin/seasons");
    return ok;
  });
}

/**
 * Make a season the live one. Only one can be active at a time — a partial
 * unique index enforces it, so any previous active season must be closed first.
 */
export async function activateSeason(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("season.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing season id.");

    const { data: active } = await supabase
      .from("seasons")
      .select("id, name")
      .eq("status", "active")
      .maybeSingle();

    if (active && active.id !== id) {
      return fail(
        `${active.name} is still running. Close it before activating another season.`,
      );
    }

    // The season started when its first Gameweek did, not when somebody got
    // round to pressing this button — the two can be months apart, and it is
    // the football that belongs in the archive. Today only if there are no
    // Gameweeks yet to ask; closing the season corrects it either way.
    const { data: gameweeks } = await supabase
      .from("gameweeks")
      .select("start_date, deadline")
      .eq("season_id", id);
    const startedOn =
      seasonStarted(gameweeks ?? []) ?? leagueToday();

    const { error } = await supabase
      .from("seasons")
      .update({ status: "active", started_on: startedOn })
      .eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "season.activate",
      entity: "seasons",
      entityId: id,
    });
    expire("seasons");
    revalidatePath("/admin/seasons");
    expire("seasons");
    revalidatePath("/", "layout");
    return ok;
  });
}
