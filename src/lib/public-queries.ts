import { createClient } from "@/utils/supabase/server";
import { outcome, type Outcome } from "@/lib/competitions";
import type { PublicMatch } from "@/components/public/match-card";
import type { StandingRow } from "@/components/public/standings-table";

/**
 * Shared read helpers for the public site. All use the RLS-scoped server
 * client; public-read policies allow anonymous access to competition data.
 */

// The relationship embeds used across match queries. Aliased FKs resolve to the
// teams table so we get names/slugs/logos for both sides.
const MATCH_SELECT =
  "id, status, home_score, away_score, penalties, home_pens, away_pens, is_two_legged, created_at, " +
  "competitions(code, slug, name), " +
  "competition_weeks(number, name), " +
  "rounds(label, number), stages(name), " +
  "home:home_team_id(name, slug, logo_url), " +
  "away:away_team_id(name, slug, logo_url)";

type RawMatch = {
  id: string;
  status: PublicMatch["status"];
  home_score: number | null;
  away_score: number | null;
  penalties: boolean;
  home_pens: number | null;
  away_pens: number | null;
  is_two_legged: boolean;
  competitions: { code: PublicMatch["competitionCode"]; slug: string; name: string } | null;
  competition_weeks: { number: number; name: string | null } | null;
  rounds: { label: string | null; number: number } | null;
  stages: { name: string } | null;
  home: { name: string; slug: string; logo_url: string | null } | null;
  away: { name: string; slug: string; logo_url: string | null } | null;
};

function weekLabel(w: { number: number; name: string | null } | null) {
  if (!w) return null;
  return w.name ? `GW${w.number} · ${w.name}` : `Gameweek ${w.number}`;
}

export function toPublicMatch(m: RawMatch): PublicMatch {
  const roundLabel = m.rounds?.label
    ? m.rounds.label
    : m.rounds?.number
      ? `Round ${m.rounds.number}`
      : null;
  const stageName = m.stages?.name ?? null;
  return {
    id: m.id,
    status: m.status,
    homeName: m.home?.name ?? null,
    awayName: m.away?.name ?? null,
    homeSlug: m.home?.slug ?? null,
    awaySlug: m.away?.slug ?? null,
    homeLogo: m.home?.logo_url ?? null,
    awayLogo: m.away?.logo_url ?? null,
    homeScore: m.home_score,
    awayScore: m.away_score,
    competitionCode: m.competitions?.code ?? "VPL",
    competitionSlug: m.competitions?.slug ?? "",
    competitionName: m.competitions?.name ?? m.competitions?.code ?? "VPL",
    roundLabel,
    stageName,
    weekLabel: weekLabel(m.competition_weeks),
    isTwoLegged: m.is_two_legged,
    penalties: m.penalties,
    homePens: m.home_pens,
    awayPens: m.away_pens,
  };
}

/** Upcoming (not yet played) matches across all competitions. */
export async function getUpcomingMatches(limit = 6): Promise<PublicMatch[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("matches")
    .select(MATCH_SELECT)
    .in("status", ["scheduled", "live"])
    .not("home_team_id", "is", null)
    .not("away_team_id", "is", null)
    .order("created_at", { ascending: true })
    .limit(limit);
  return ((data as RawMatch[] | null) ?? []).map(toPublicMatch);
}

/** Most recently played matches across all competitions. */
export async function getRecentResults(limit = 6): Promise<PublicMatch[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("matches")
    .select(MATCH_SELECT)
    .eq("status", "played")
    .order("created_at", { ascending: false })
    .limit(limit);
  return ((data as RawMatch[] | null) ?? []).map(toPublicMatch);
}

/**
 * Compute a per-team last-5 form guide for a set of teams within an optional
 * competition scope. Returns a map teamId → most-recent-last outcomes.
 */
export async function getFormGuides(
  teamIds: string[],
  competitionId?: string,
): Promise<Map<string, Outcome[]>> {
  const result = new Map<string, Outcome[]>();
  if (teamIds.length === 0) return result;

  const supabase = await createClient();
  let query = supabase
    .from("matches")
    .select(
      "home_team_id, away_team_id, home_score, away_score, created_at, status",
    )
    .eq("status", "played")
    .not("home_score", "is", null)
    .not("away_score", "is", null)
    .order("created_at", { ascending: true });
  if (competitionId) query = query.eq("competition_id", competitionId);

  const { data } = await query;
  for (const m of data ?? []) {
    if (m.home_team_id && teamIds.includes(m.home_team_id)) {
      const arr = result.get(m.home_team_id) ?? [];
      arr.push(outcome(m.home_score!, m.away_score!));
      result.set(m.home_team_id, arr);
    }
    if (m.away_team_id && teamIds.includes(m.away_team_id)) {
      const arr = result.get(m.away_team_id) ?? [];
      arr.push(outcome(m.away_score!, m.home_score!));
      result.set(m.away_team_id, arr);
    }
  }
  // Keep only the last 5 for each team.
  for (const [k, v] of result) result.set(k, v.slice(-5));
  return result;
}

/**
 * Standings rows for a stage (optionally a single group), joined to team info
 * and enriched with each team's form guide (competition-scoped).
 */
export async function getStandings(
  stageId: string,
  competitionId: string,
  groupId?: string,
): Promise<StandingRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("standings")
    .select(
      "team_id, rank, played, won, drawn, lost, goals_for, goals_against, goal_diff, points, teams(name, slug, logo_url)",
    )
    .eq("stage_id", stageId)
    .order("rank", { ascending: true });
  if (groupId) query = query.eq("group_id", groupId);

  const { data } = await query;
  const rows = data ?? [];
  const forms = await getFormGuides(
    rows.map((r) => r.team_id),
    competitionId,
  );

  return rows.map((r) => ({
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
    form: forms.get(r.team_id) ?? [],
  }));
}
