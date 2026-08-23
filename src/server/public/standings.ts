import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import { outcome, type Outcome } from "@/lib/competitions";

export type StandingRow = {
  rank: number | null;
  teamId: string;
  teamName: string;
  teamSlug: string | null;
  teamLogo: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: Outcome[];
};

/**
 * Last-five form for every team in a competition, in one query.
 *
 * The old implementation ran a full match scan per table and filtered in
 * JavaScript, so a page with four group tables scanned the season four times
 * (audit defect P2).
 */
export async function getFormGuides(
  competitionId: string,
): Promise<Map<string, Outcome[]>> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.standings);
  const supabase = publicClient();
  const { data } = await supabase
    .from("matches")
    .select("home_team_id, away_team_id, home_score, away_score, gameweek_id, created_at")
    .eq("competition_id", competitionId)
    .eq("status", "played")
    .not("home_score", "is", null)
    .not("away_score", "is", null)
    .order("created_at", { ascending: true });

  const form = new Map<string, Outcome[]>();
  for (const m of data ?? []) {
    if (m.home_team_id && m.home_score !== null && m.away_score !== null) {
      const list = form.get(m.home_team_id) ?? [];
      list.push(outcome(m.home_score, m.away_score));
      form.set(m.home_team_id, list);
    }
    if (m.away_team_id && m.home_score !== null && m.away_score !== null) {
      const list = form.get(m.away_team_id) ?? [];
      list.push(outcome(m.away_score, m.home_score));
      form.set(m.away_team_id, list);
    }
  }
  for (const [team, list] of form) form.set(team, list.slice(-5));
  return form;
}

/**
 * One table: a whole league stage, or a single group inside a group stage.
 * Rank comes from the database — points → GD → GF → head-to-head → the admin's
 * decision when teams are still exactly level (D19–D21).
 */
export async function getStandings(
  stageId: string,
  groupId: string | null,
  form: Map<string, Outcome[]>,
): Promise<StandingRow[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.standings);
  const supabase = publicClient();
  let query = supabase
    .from("standings")
    .select(
      "team_id, rank, played, won, drawn, lost, goals_for, goals_against, goal_diff, points, teams(name, slug, logo_url)",
    )
    .eq("stage_id", stageId)
    .order("rank", { ascending: true });

  query = groupId ? query.eq("group_id", groupId) : query.is("group_id", null);

  const { data } = await query;

  return (data ?? []).map((r) => ({
    rank: r.rank,
    teamId: r.team_id,
    teamName: r.teams?.name ?? "—",
    teamSlug: r.teams?.slug ?? null,
    teamLogo: r.teams?.logo_url ?? null,
    played: r.played,
    won: r.won,
    drawn: r.drawn,
    lost: r.lost,
    goalsFor: r.goals_for,
    goalsAgainst: r.goals_against,
    goalDiff: r.goal_diff ?? 0,
    points: r.points,
    form: form.get(r.team_id) ?? [],
  }));
}

/** Every table in a competition, labelled — one per league stage or group. */
export async function getCompetitionTables(competitionId: string): Promise<
  { label: string; rows: StandingRow[] }[]
> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.standings);
  const supabase = publicClient();
  const { data: stages } = await supabase
    .from("stages")
    .select("id, name, type, order, groups(id, name, order)")
    .eq("competition_id", competitionId)
    .neq("type", "knockout")
    .order("order");

  if (!stages || stages.length === 0) return [];

  const form = await getFormGuides(competitionId);
  const tables: { label: string; rows: StandingRow[] }[] = [];

  for (const stage of stages) {
    const groups = [...(stage.groups ?? [])].sort((a, b) => a.order - b.order);
    if (groups.length > 0) {
      for (const group of groups) {
        tables.push({
          label: `${stage.name} — ${group.name}`,
          rows: await getStandings(stage.id, group.id, form),
        });
      }
    } else {
      tables.push({
        label: stages.length > 1 ? stage.name : "Standings",
        rows: await getStandings(stage.id, null, form),
      });
    }
  }

  return tables;
}
