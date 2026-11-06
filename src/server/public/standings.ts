import "server-only";

import { must } from "@/server/public/must";
import { onlyGames } from "@/server/public/only-games";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import { type Outcome } from "@/lib/competitions";
import { type FormMatch } from "@/lib/form-guide";
import {
  groupAdjustments,
  lastFiveForm,
  layoutTables,
  rankSeasonForm,
  tableKey,
  toStandingRow,
  type Adjustment,
  type FormClub,
  type SeasonForm,
  type StandingRow,
  type StandingTable,
} from "@/lib/standings-view";

export type { Adjustment, StandingRow, SeasonForm } from "@/lib/standings-view";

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
  // A tie is a bracket node, not a game: its aggregate would count as a
  // third result on top of the two legs it is the sum of (0025).
  const data = must(await onlyGames(
    supabase
      .from("matches")
      .select(
        "home_team_id, away_team_id, home_score, away_score, created_at, competitions(code), gameweeks(number), rounds(number), home:home_team_id(name)",
      )
      .eq("competition_id", competitionId),
  )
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
  return lastFiveForm(played);
}

const STANDING_COLUMNS =
  "stage_id, group_id, team_id, rank, played, won, drawn, lost, goals_for, goals_against, goal_diff, points, adjustment, total_points, teams(name, slug, logo_url)";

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

  return groupAdjustments(data ?? []);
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
): Promise<StandingTable[]> {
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
    const key = tableKey(row.stage_id, row.group_id);
    const list = byTable.get(key) ?? [];
    list.push(toStandingRow(row, form));
    byTable.set(key, list);
  }

  return layoutTables(stages, byTable, adjustments);
}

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

  // A tie is a bracket node, not a game: its aggregate would count as a
  // third result on top of the two legs it is the sum of (0025).
  const data = must(await onlyGames(
    supabase
      .from("matches")
      .select(
        "home_team_id, away_team_id, home_score, away_score, created_at, competitions!inner(season_id, code), gameweeks(number), rounds(number), home:home_team_id(name, slug, logo_url), away:away_team_id(name, slug, logo_url)",
      )
      .eq("competitions.season_id", seasonId),
  )
    .eq("status", "played")
    .not("home_score", "is", null)
    .not("away_score", "is", null)
    .order("created_at", { ascending: true }));

  type Club = FormClub | null;
  const clubs = new Map<string, FormClub>();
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
  return rankSeasonForm(played, clubs);
}
