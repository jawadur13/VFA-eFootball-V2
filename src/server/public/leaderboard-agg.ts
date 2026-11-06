import type { LeaderboardRow, Metric } from "@/server/public/stats";

export type StatRow = {
  player_id: string;
  goals: number;
  assists: number;
  players: { name: string } | null;
  teams: { name: string; slug: string | null; logo_url: string | null } | null;
};

/** Sum stat rows per player, rank by the metric (then name) and cut to `limit`. */
export function aggregateLeaderboard(
  rows: StatRow[],
  metric: Metric,
  limit: number,
): LeaderboardRow[] {
  const totals = new Map<string, LeaderboardRow>();
  for (const row of rows) {
    const existing = totals.get(row.player_id);
    if (existing) {
      existing.goals += row.goals;
      existing.assists += row.assists;
      existing.involvement += row.goals + row.assists;
      continue;
    }
    totals.set(row.player_id, {
      playerId: row.player_id,
      playerName: row.players?.name ?? "—",
      teamName: row.teams?.name ?? "—",
      teamSlug: row.teams?.slug ?? null,
      teamLogo: row.teams?.logo_url ?? null,
      goals: row.goals,
      assists: row.assists,
      involvement: row.goals + row.assists,
    });
  }

  return [...totals.values()]
    .filter((r) => r[metric] > 0)
    .sort((a, b) => b[metric] - a[metric] || a.playerName.localeCompare(b.playerName))
    .slice(0, limit);
}
