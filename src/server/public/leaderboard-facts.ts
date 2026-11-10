import type { LeaderboardRow } from "@/server/public/stats";

/** The two columns of a match a leaderboard needs beyond goals and assists. */
export type MatchFactRow = {
  home_team_id: string | null;
  away_team_id: string | null;
  motm_player_id: string | null;
};

/**
 * Add man-of-the-match counts and club games to leaderboard rows.
 *
 * No line-ups are recorded (D4/D29), so "games" can only be the club's played
 * games in the same scope, not appearances: goals per match is therefore goals
 * per *club* match. The page says so in the column's accessible name.
 */
export function attachMatchFacts(
  rows: readonly LeaderboardRow[],
  matches: readonly MatchFactRow[],
): LeaderboardRow[] {
  const games = new Map<string, number>();
  const motm = new Map<string, number>();
  for (const match of matches) {
    for (const id of [match.home_team_id, match.away_team_id]) {
      if (id) games.set(id, (games.get(id) ?? 0) + 1);
    }
    if (match.motm_player_id) {
      motm.set(match.motm_player_id, (motm.get(match.motm_player_id) ?? 0) + 1);
    }
  }
  return rows.map((row) => ({
    ...row,
    motm: motm.get(row.playerId) ?? 0,
    clubMatches: (row.teamId && games.get(row.teamId)) || null,
  }));
}

/** Goals per club match to two places, or null when there is nothing to divide by. */
export function goalsPerMatch(row: Pick<LeaderboardRow, "goals" | "clubMatches">): number | null {
  if (!row.clubMatches) return null;
  return Math.round((row.goals / row.clubMatches) * 100) / 100;
}
