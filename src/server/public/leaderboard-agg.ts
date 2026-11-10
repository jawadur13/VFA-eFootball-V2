import type { LeaderboardRow, Metric } from "@/server/public/stats";

export type StatRow = {
  player_id: string;
  goals: number;
  assists: number;
  players: { name: string } | null;
  teams: { id?: string; name: string; slug: string | null; logo_url: string | null } | null;
  /** When the match was, to settle which club is the player's most recent. */
  matches?: { created_at: string; gameweeks: { number: number } | null } | null;
};

type Team = NonNullable<StatRow["teams"]>;

/** Later Gameweek wins; with no Gameweek, the later-created match does. */
function isLater(a: StatRow["matches"], b: StatRow["matches"]): boolean {
  const gwA = a?.gameweeks?.number ?? -1;
  const gwB = b?.gameweeks?.number ?? -1;
  if (gwA !== gwB) return gwA > gwB;
  return (a?.created_at ?? "") > (b?.created_at ?? "");
}

/**
 * The club a transferred player is listed under: the one they appeared for
 * most that season, and on a tie the one they appeared for last. Independent of
 * the order the rows arrive in.
 */
function pickClub(rows: StatRow[]): Team | null {
  const byClub = new Map<string, { team: Team | null; n: number; last: StatRow["matches"] }>();
  for (const row of rows) {
    const key = row.teams?.slug ?? row.teams?.name ?? "";
    const entry = byClub.get(key) ?? { team: row.teams, n: 0, last: null };
    entry.n += 1;
    if (!entry.last || isLater(row.matches, entry.last)) entry.last = row.matches ?? null;
    byClub.set(key, entry);
  }
  let best: { team: Team | null; n: number; last: StatRow["matches"] } | null = null;
  for (const entry of byClub.values()) {
    if (!best || entry.n > best.n || (entry.n === best.n && isLater(entry.last, best.last))) {
      best = entry;
    }
  }
  return best?.team ?? null;
}

/** Sum stat rows per player, rank by the metric (then name) and cut to `limit`. */
export function aggregateLeaderboard(
  rows: StatRow[],
  metric: Metric,
  limit: number,
): LeaderboardRow[] {
  const totals = new Map<string, LeaderboardRow>();
  const perPlayer = new Map<string, StatRow[]>();
  for (const row of rows) {
    const list = perPlayer.get(row.player_id);
    if (list) list.push(row);
    else perPlayer.set(row.player_id, [row]);
  }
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
      teamId: row.teams?.id ?? null,
      motm: 0,
      clubMatches: null,
      goals: row.goals,
      assists: row.assists,
      involvement: row.goals + row.assists,
    });
  }

  for (const [id, entry] of totals) {
    const club = pickClub(perPlayer.get(id) ?? []);
    entry.teamName = club?.name ?? "—";
    entry.teamSlug = club?.slug ?? null;
    entry.teamLogo = club?.logo_url ?? null;
    entry.teamId = club?.id ?? null;
  }

  return [...totals.values()]
    .filter((r) => r[metric] > 0)
    .sort((a, b) => b[metric] - a[metric] || a.playerName.localeCompare(b.playerName))
    .slice(0, limit);
}
