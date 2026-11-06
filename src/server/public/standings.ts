import "server-only";

import { must } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import { type Outcome } from "@/lib/competitions";
import { formRuns, type FormMatch } from "@/lib/form-guide";

/** Points an admin docked or awarded, and why. */
export type Adjustment = {
  teamId: string;
  teamName: string;
  points: number;
  reason: string;
};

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
  /** Earned on the pitch. */
  points: number;
  /** Docked or awarded by an admin — zero for almost every club. */
  adjustment: number;
  /** What the table is ranked on, and what the Pts column shows. */
  totalPoints: number;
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
  const data = must(await supabase
    .from("matches")
    .select(
      "home_team_id, away_team_id, home_score, away_score, created_at, competitions(code), gameweeks(number), rounds(number), home:home_team_id(name)",
    )
    .eq("competition_id", competitionId)
    // A tie is a bracket node, not a game: its aggregate would count as a
    // third result on top of the two legs it is the sum of (0025).
    .eq("is_two_legged", false)
    .eq("status", "played")
    .not("home_score", "is", null)
    .not("away_score", "is", null)
    .order("created_at", { ascending: true }));

  // Played order is the site's match order, not created_at alone (DOM-10).
  const played: FormMatch[] = [];
  for (const m of data ?? []) {
    if (m.home_score === null || m.away_score === null) continue;
    played.push({
      homeTeamId: m.home_team_id,
      awayTeamId: m.away_team_id,
      homeScore: m.home_score,
      awayScore: m.away_score,
      competitionCode: m.competitions?.code ?? "VPL",
      gameweekNumber: m.gameweeks?.number ?? null,
      roundNumber: m.rounds?.number ?? null,
      createdAt: m.created_at,
      homeName: m.home?.name ?? null,
    });
  }
  const form = formRuns(played);
  for (const [team, list] of form) form.set(team, list.slice(-5));
  return form;
}

const STANDING_COLUMNS =
  "stage_id, group_id, team_id, rank, played, won, drawn, lost, goals_for, goals_against, goal_diff, points, adjustment, total_points, teams(name, slug, logo_url)";

type StandingQueryRow = {
  team_id: string;
  rank: number | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  goal_diff: number | null;
  points: number;
  adjustment: number;
  total_points: number | null;
  teams: { name: string; slug: string | null; logo_url: string | null } | null;
};

function toStandingRow(row: StandingQueryRow, form: Map<string, Outcome[]>): StandingRow {
  return {
    rank: row.rank,
    teamId: row.team_id,
    teamName: row.teams?.name ?? "—",
    teamSlug: row.teams?.slug ?? null,
    teamLogo: row.teams?.logo_url ?? null,
    played: row.played,
    won: row.won,
    drawn: row.drawn,
    lost: row.lost,
    goalsFor: row.goals_for,
    goalsAgainst: row.goals_against,
    goalDiff: row.goal_diff ?? 0,
    points: row.points,
    adjustment: row.adjustment,
    totalPoints: row.total_points ?? row.points,
    form: form.get(row.team_id) ?? [],
  };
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
    .select(STANDING_COLUMNS)
    .eq("stage_id", stageId)
    .order("rank", { ascending: true });

  query = groupId ? query.eq("group_id", groupId) : query.is("group_id", null);

  const data = must(await query);
  return (data ?? []).map((row) => toStandingRow(row, form));
}

/**
 * Points an admin docked or awarded, keyed by stage and group.
 *
 * Public on purpose: a table whose points do not follow from its own W/D/L
 * reads as a bug unless it says why (rulebook §15.2).
 */
async function adjustmentsFor(stageIds: string[]): Promise<Map<string, Adjustment[]>> {
  const supabase = publicClient();
  const data = must(await supabase
    .from("standings_adjustments")
    .select("stage_id, group_id, team_id, points, reason, teams(name)")
    .in("stage_id", stageIds)
    .order("created_at"));

  const byTable = new Map<string, Adjustment[]>();
  for (const row of data ?? []) {
    const key = `${row.stage_id}|${row.group_id ?? ""}`;
    const list = byTable.get(key) ?? [];
    list.push({
      teamId: row.team_id,
      teamName: row.teams?.name ?? "—",
      points: row.points,
      reason: row.reason,
    });
    byTable.set(key, list);
  }
  return byTable;
}

/**
 * Every table in a competition, labelled — one per league stage or group.
 *
 * One query for all of them. The old version called getStandings() per group,
 * so a competition with four groups scanned the standings four times and a
 * page with several competitions multiplied that again (audit defect P2).
 */
export async function getCompetitionTables(
  competitionId: string,
): Promise<{ label: string; rows: StandingRow[]; adjustments: Adjustment[] }[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.standings);
  const supabase = publicClient();
  const stages = must(await supabase
    .from("stages")
    .select("id, name, type, order, groups(id, name, order)")
    .eq("competition_id", competitionId)
    .neq("type", "knockout")
    .order("order"));

  if (!stages || stages.length === 0) return [];

  const stageIds = stages.map((stage) => stage.id);
  const [form, rowsRes, adjustments] = await Promise.all([
    getFormGuides(competitionId),
    supabase
      .from("standings")
      .select(STANDING_COLUMNS)
      .in("stage_id", stageIds)
      .order("rank", { ascending: true }),
    adjustmentsFor(stageIds),
  ]);
  const rows = must(rowsRes);

  // Keyed by stage and group so a table is a lookup, not another round trip.
  const byTable = new Map<string, StandingRow[]>();
  for (const row of rows ?? []) {
    const key = `${row.stage_id}|${row.group_id ?? ""}`;
    const list = byTable.get(key) ?? [];
    list.push(toStandingRow(row, form));
    byTable.set(key, list);
  }

  const tables: { label: string; rows: StandingRow[]; adjustments: Adjustment[] }[] = [];
  for (const stage of stages) {
    const groups = [...(stage.groups ?? [])].sort((a, b) => a.order - b.order);
    if (groups.length > 0) {
      for (const group of groups) {
        tables.push({
          label: `${stage.name} — ${group.name}`,
          rows: byTable.get(`${stage.id}|${group.id}`) ?? [],
          adjustments: adjustments.get(`${stage.id}|${group.id}`) ?? [],
        });
      }
    } else {
      tables.push({
        label: stages.length > 1 ? stage.name : "Standings",
        rows: byTable.get(`${stage.id}|`) ?? [],
        adjustments: adjustments.get(`${stage.id}|`) ?? [],
      });
    }
  }

  return tables;
}

export type SeasonForm = {
  teamId: string;
  teamName: string;
  teamSlug: string | null;
  teamLogo: string | null;
  /** Most recent last, at most five. */
  form: Outcome[];
  /** Wins minus losses over that run — what "hot" and "cold" are ranked on. */
  momentum: number;
};

/**
 * Last-five form across every competition in a season, per club.
 *
 * `getFormGuides` answers this per competition, which is right for a table:
 * a club's league form is a league fact. For "who is in form right now" it is
 * the wrong shape — a club playing a cup tie and a league match in the same
 * week has two separate runs of five, and neither is the answer.
 *
 * So this reads the season whole. Momentum is wins minus losses, which is
 * enough to separate a club on a run from one that is not; two clubs on the
 * same momentum are then split by how recently they won.
 */
export async function getSeasonForm(seasonId: string): Promise<SeasonForm[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.standings, TAG.matches);
  const supabase = publicClient();

  const data = must(await supabase
    .from("matches")
    .select(
      "home_team_id, away_team_id, home_score, away_score, created_at, competitions!inner(season_id, code), gameweeks(number), rounds(number), home:home_team_id(name, slug, logo_url), away:away_team_id(name, slug, logo_url)",
    )
    .eq("competitions.season_id", seasonId)
    // A tie is a bracket node, not a game: its aggregate would count as a
    // third result on top of the two legs it is the sum of (0025).
    .eq("is_two_legged", false)
    .eq("status", "played")
    .not("home_score", "is", null)
    .not("away_score", "is", null)
    .order("created_at", { ascending: true }));

  type Club = { name: string; slug: string; logo_url: string | null } | null;
  const clubs = new Map<string, Club>();
  const played: FormMatch[] = [];

  for (const match of data ?? []) {
    if (match.home_score === null || match.away_score === null) continue;
    const home = match.home as Club;
    const away = match.away as Club;
    if (match.home_team_id && home) clubs.set(match.home_team_id, home);
    if (match.away_team_id && away) clubs.set(match.away_team_id, away);
    played.push({
      homeTeamId: match.home_team_id,
      awayTeamId: match.away_team_id,
      homeScore: match.home_score,
      awayScore: match.away_score,
      competitionCode: match.competitions.code,
      gameweekNumber: match.gameweeks?.number ?? null,
      roundNumber: match.rounds?.number ?? null,
      createdAt: match.created_at,
      homeName: home?.name ?? null,
    });
  }

  // Across competitions, in the site's match order (DOM-10).
  const runs = formRuns(played);

  const rows: SeasonForm[] = [];
  for (const [teamId, run] of runs) {
    const form = run.slice(-5);
    const club = clubs.get(teamId);
    rows.push({
      teamId,
      teamName: club?.name ?? "Unknown club",
      teamSlug: club?.slug ?? null,
      teamLogo: club?.logo_url ?? null,
      form,
      momentum:
        form.filter((o) => o === "W").length - form.filter((o) => o === "L").length,
    });
  }

  return rows.sort((a, b) => {
    if (b.momentum !== a.momentum) return b.momentum - a.momentum;
    // Same momentum: the club that won most recently is the hotter of the two.
    const lastWin = (row: SeasonForm) => row.form.lastIndexOf("W");
    return lastWin(b) - lastWin(a);
  });
}
