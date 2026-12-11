import { aggregateLeaderboard, type StatRow } from "@/server/public/leaderboard-agg";
import type { LeaderboardRow } from "@/server/public/stats";

/**
 * The all-time player leaderboards on the records page: every season's stat
 * rows added together.
 *
 * Pure, so the rules are tested without a database. The read is
 * `getAllTimePlayers` in records.ts.
 */

type Team = NonNullable<StatRow["teams"]>;

export type SeasonRef = { name: string; slug: string; number: number };

/**
 * A stat row, with the season it belongs to. The Gameweek is optional because
 * it is not used here (see below), so the read need not fetch it.
 */
export type AllTimeStatRow = Omit<StatRow, "matches"> & {
  matches?: { created_at: string; gameweeks?: { number: number } | null } | null;
  competitions?: { seasons: SeasonRef | null } | null;
};

/**
 * A played game's man of the match, with the player's current club. A player
 * with no goals or assists has no stat rows, so this is the only place the
 * leaderboard can learn their name.
 */
export type MotmRow = {
  motm_player_id: string | null;
  motm: { name: string; teams: Team | null } | null;
};

export type AllTimePlayer = LeaderboardRow & { rank: number };

export type AllTimeLeaders = {
  goals: AllTimePlayer[];
  assists: AllTimePlayer[];
  motm: AllTimePlayer[];
  /** The earliest season with scorers on record; null when there are none. */
  since: SeasonRef | null;
};

export const ALL_TIME_LIMIT = 10;

type Key = "goals" | "assists" | "motm" | "involvement";

/**
 * The top `limit` by `key`. Level players share a rank (1, 1, 3). Order within
 * a tie is by `then` and then by name.
 */
function top(rows: LeaderboardRow[], key: Key, then: Key, limit: number): AllTimePlayer[] {
  const sorted = rows
    .filter((row) => row[key] > 0)
    .sort(
      (a, b) =>
        b[key] - a[key] || b[then] - a[then] || a.playerName.localeCompare(b.playerName),
    )
    .slice(0, limit);
  const out: AllTimePlayer[] = [];
  sorted.forEach((row, index) => {
    const previous = out[index - 1];
    const rank = previous && sorted[index - 1][key] === row[key] ? previous.rank : index + 1;
    out.push({ ...row, rank });
  });
  return out;
}

export function allTimeLeaders(
  stats: readonly AllTimeStatRow[],
  motm: readonly MotmRow[],
  limit = ALL_TIME_LIMIT,
): AllTimeLeaders {
  /*
    The club shown is the one a player scored or assisted for most, as on the
    season leaderboard. That rule settles a tie by the later match, and inside
    one season the later match has the higher Gameweek number. Across seasons it
    does not: Season 08's Gameweek 17 is older than Season 09's Gameweek 3. So
    the Gameweek is dropped here and the tie is settled by the match's date.
  */
  const dated: StatRow[] = stats.map((row) => ({
    ...row,
    matches: row.matches ? { created_at: row.matches.created_at, gameweeks: null } : null,
  }));
  const totals = new Map(
    aggregateLeaderboard(dated, "involvement", Number.POSITIVE_INFINITY).map((row) => [
      row.playerId,
      row,
    ]),
  );

  const awards = new Map<string, number>();
  const named = new Map<string, NonNullable<MotmRow["motm"]>>();
  for (const row of motm) {
    if (!row.motm_player_id) continue;
    awards.set(row.motm_player_id, (awards.get(row.motm_player_id) ?? 0) + 1);
    if (row.motm) named.set(row.motm_player_id, row.motm);
  }
  for (const [playerId, count] of awards) {
    const existing = totals.get(playerId);
    if (existing) {
      existing.motm = count;
      continue;
    }
    // No goals or assists anywhere, so no stat club: the club they are at now.
    const player = named.get(playerId);
    totals.set(playerId, {
      playerId,
      playerName: player?.name ?? "—",
      teamName: player?.teams?.name ?? "—",
      teamSlug: player?.teams?.slug ?? null,
      teamLogo: player?.teams?.logo_url ?? null,
      teamId: player?.teams?.id ?? null,
      motm: count,
      clubMatches: null,
      goals: 0,
      assists: 0,
      involvement: 0,
    });
  }

  let since: SeasonRef | null = null;
  for (const row of stats) {
    const season = row.competitions?.seasons;
    if (season && (!since || season.number < since.number)) since = season;
  }

  const all = [...totals.values()];
  return {
    goals: top(all, "goals", "assists", limit),
    assists: top(all, "assists", "goals", limit),
    motm: top(all, "motm", "involvement", limit),
    since,
  };
}
