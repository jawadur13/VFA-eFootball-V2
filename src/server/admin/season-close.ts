import "server-only";

import { authedClient } from "@/server/db";
import type { Database } from "@/lib/database.types";
import { isGame } from "@/lib/tie";
import { knockoutChampion, type BracketRow } from "@/lib/season-champion";

/**
 * Everything the close dialog needs to show, computed in one pass.
 *
 * Closing a season is near-irreversible — only the owner can undo it — so the
 * admin is shown what is unfinished *before* the confirmation rather than
 * being blocked by it: deadlines and stragglers are informational (D6/D18).
 * Spec: docs/audit/07-spec-multi-season-archive.md §3.1.
 */

type Code = Database["public"]["Enums"]["competition_code"];
type Format = Database["public"]["Enums"]["competition_format"];

export type TeamOption = { id: string; name: string };

export type PlayerAward = {
  playerId: string;
  name: string;
  teamId: string | null;
  value: number;
};

export type CompetitionCloseReport = {
  id: string;
  code: Code;
  name: string;
  format: Format;
  totalMatches: number;
  unplayedMatches: number;
  /** Where the champion came from, so the dialog can explain itself. */
  source: "final" | "table" | "none";
  champion: TeamOption | null;
  runnerUp: TeamOption | null;
  teams: TeamOption[];
  topScorers: PlayerAward[];
  topAssisters: PlayerAward[];
};

export type SeasonCloseReport = {
  competitions: CompetitionCloseReport[];
  activeGameweeks: number;
  unplayedTotal: number;
  withoutChampion: number;
  combinedTopScorers: PlayerAward[];
  combinedTopAssisters: PlayerAward[];
  rulebookPublished: boolean;
};

/** Every player level on the highest total wins — joint awards are real (D39). */
function leaders(rows: PlayerAward[]): PlayerAward[] {
  const best = rows.reduce((max, row) => Math.max(max, row.value), 0);
  if (best <= 0) return [];
  return rows
    .filter((row) => row.value === best)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function buildSeasonCloseReport(
  seasonId: string,
): Promise<SeasonCloseReport> {
  const supabase = await authedClient();

  const { data: competitionRows } = await supabase
    .from("competitions")
    .select("id, code, name, format")
    .eq("season_id", seasonId);
  const competitions = competitionRows ?? [];
  const competitionIds = competitions.map((c) => c.id);
  const nowhere = ["00000000-0000-0000-0000-000000000000"];
  const scoped = (ids: string[]) => (ids.length > 0 ? ids : nowhere);

  const [
    { data: stageRows },
    { data: matchRows },
    { data: participantRows },
    { data: gameweekRows },
    { data: publications },
  ] = await Promise.all([
    supabase
      .from("stages")
      .select("id, competition_id, type, order")
      .in("competition_id", scoped(competitionIds)),
    supabase
      .from("matches")
      .select(
        "id, competition_id, stage_id, round_id, status, home_team_id, away_team_id, winner_team_id, next_match_id, bracket_slot, is_two_legged, tie_id, leg, decider_match_id",
      )
      .in("competition_id", scoped(competitionIds)),
    supabase
      .from("competition_teams")
      .select("competition_id, team_id, teams(name)")
      .in("competition_id", scoped(competitionIds)),
    supabase
      .from("gameweeks")
      .select("id")
      .eq("season_id", seasonId)
      .eq("status", "active"),
    supabase.from("rule_publications").select("id").limit(1),
  ]);

  const stages = stageRows ?? [];
  const matches = matchRows ?? [];
  const stageIds = stages.map((s) => s.id);

  const [{ data: roundRows }, { data: standingRows }] = await Promise.all([
    supabase
      .from("rounds")
      .select("id, stage_id, number, label")
      .in("stage_id", scoped(stageIds)),
    supabase
      .from("standings")
      .select("stage_id, team_id, rank")
      .in("stage_id", scoped(stageIds))
      .is("group_id", null)
      .in("rank", [1, 2]),
  ]);

  const roundById = new Map((roundRows ?? []).map((r) => [r.id, r]));

  // The views are per (player × competition × team), so a player who changed
  // clubs mid-season is summed rather than counted twice.
  const [{ data: perCompetition }, { data: perSeason }] = await Promise.all([
    supabase
      .from("player_competition_stats")
      .select("player_id, competition_id, goals, assists")
      .in("competition_id", scoped(competitionIds)),
    supabase
      .from("player_season_stats")
      .select("player_id, goals, assists")
      .eq("season_id", seasonId),
  ]);

  const playerIds = new Set<string>();
  for (const row of perCompetition ?? []) if (row.player_id) playerIds.add(row.player_id);
  for (const row of perSeason ?? []) if (row.player_id) playerIds.add(row.player_id);

  const { data: playerRows } = await supabase
    .from("players")
    .select("id, name, team_id")
    .in("id", scoped([...playerIds]));
  const playerName = new Map((playerRows ?? []).map((p) => [p.id, p.name]));
  const playerTeam = new Map((playerRows ?? []).map((p) => [p.id, p.team_id]));

  const teamNames = new Map<string, string>();
  const teamsByCompetition = new Map<string, TeamOption[]>();
  for (const row of participantRows ?? []) {
    const name = row.teams?.name ?? "—";
    teamNames.set(row.team_id, name);
    const list = teamsByCompetition.get(row.competition_id) ?? [];
    list.push({ id: row.team_id, name });
    teamsByCompetition.set(row.competition_id, list);
  }

  const option = (teamId: string | null): TeamOption | null =>
    teamId ? { id: teamId, name: teamNames.get(teamId) ?? "—" } : null;

  const award = (totals: Map<string, number>): PlayerAward[] =>
    leaders(
      [...totals].map(([playerId, value]) => ({
        playerId,
        name: playerName.get(playerId) ?? "—",
        teamId: playerTeam.get(playerId) ?? null,
        value,
      })),
    );

  const report: CompetitionCloseReport[] = competitions.map((competition) => {
    const own = matches.filter((m) => m.competition_id === competition.id);
    const ownStages = stages.filter((s) => s.competition_id === competition.id);
    const knockoutStages = new Set(
      ownStages.filter((s) => s.type === "knockout").map((s) => s.id),
    );

    let source: CompetitionCloseReport["source"] = "none";
    let champion: TeamOption | null = null;
    let runnerUp: TeamOption | null = null;

    if (knockoutStages.size > 0) {
      // See src/lib/season-champion.ts: legs and deciders are not the final,
      // a tie node is, and a 3rd-place game in the last round is left out.
      const order = new Map(ownStages.map((s) => [s.id, s.order]));
      const bracket: BracketRow[] = own
        .filter((m) => knockoutStages.has(m.stage_id))
        .map((m) => {
          const round = m.round_id ? roundById.get(m.round_id) : undefined;
          return {
            id: m.id,
            stageId: m.stage_id,
            stageOrder: order.get(m.stage_id) ?? 0,
            roundNumber: round?.number ?? null,
            roundLabel: round?.label ?? null,
            bracketSlot: m.bracket_slot,
            nextMatchId: m.next_match_id,
            isTwoLegged: m.is_two_legged,
            tieId: m.tie_id,
            leg: m.leg,
            deciderMatchId: m.decider_match_id,
            status: m.status,
            homeTeamId: m.home_team_id,
            awayTeamId: m.away_team_id,
            winnerTeamId: m.winner_team_id,
          };
        });
      const verdict = knockoutChampion(bracket);
      if (verdict.kind === "decided") {
        source = "final";
        champion = option(verdict.champion);
        runnerUp = option(verdict.runnerUp);
      }
    }

    if (source === "none") {
      // A league decides itself. Groups alone cannot, so they stay unresolved.
      const league = ownStages
        .filter((s) => s.type === "league")
        .sort((a, b) => b.order - a.order)[0];
      if (league) {
        const rows = (standingRows ?? []).filter((r) => r.stage_id === league.id);
        const first = rows.find((r) => r.rank === 1);
        const second = rows.find((r) => r.rank === 2);
        if (first) {
          source = "table";
          champion = option(first.team_id);
          runnerUp = option(second?.team_id ?? null);
        }
      }
    }

    const goals = new Map<string, number>();
    const assists = new Map<string, number>();
    for (const row of perCompetition ?? []) {
      if (row.competition_id !== competition.id || !row.player_id) continue;
      goals.set(row.player_id, (goals.get(row.player_id) ?? 0) + (row.goals ?? 0));
      assists.set(row.player_id, (assists.get(row.player_id) ?? 0) + (row.assists ?? 0));
    }

    // A tie node is a bracket entry, not a game: its legs are counted instead.
    const gamesOnly = own.filter((m) => isGame({ isTwoLegged: m.is_two_legged, tieId: m.tie_id, leg: m.leg }));

    return {
      id: competition.id,
      code: competition.code,
      name: competition.name,
      format: competition.format,
      totalMatches: gamesOnly.length,
      unplayedMatches: gamesOnly.filter((m) => m.status !== "played" && m.status !== "bye")
        .length,
      source,
      champion,
      runnerUp,
      teams: (teamsByCompetition.get(competition.id) ?? []).sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
      topScorers: award(goals),
      topAssisters: award(assists),
    };
  });

  const seasonGoals = new Map<string, number>();
  const seasonAssists = new Map<string, number>();
  for (const row of perSeason ?? []) {
    if (!row.player_id) continue;
    seasonGoals.set(row.player_id, (seasonGoals.get(row.player_id) ?? 0) + (row.goals ?? 0));
    seasonAssists.set(
      row.player_id,
      (seasonAssists.get(row.player_id) ?? 0) + (row.assists ?? 0),
    );
  }

  return {
    competitions: report,
    activeGameweeks: (gameweekRows ?? []).length,
    unplayedTotal: report.reduce((sum, c) => sum + c.unplayedMatches, 0),
    withoutChampion: report.filter((c) => c.champion === null).length,
    combinedTopScorers: award(seasonGoals),
    combinedTopAssisters: award(seasonAssists),
    rulebookPublished: (publications ?? []).length > 0,
  };
}

/** The phrase the admin has to type. Kept here so the UI and the action agree. */
export function closePhrase(number: number): string {
  return `CLOSE SEASON ${String(number).padStart(2, "0")}`;
}
