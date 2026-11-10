import { compareMatches, type Orderable } from "@/lib/match-order";

/**
 * Pure shaping for the club overview: the last five, the biggest win and the
 * finishing-position line. All of it works over matches and history the club
 * page has already loaded, so none of it costs a query.
 */

export type OverviewMatch = Orderable & {
  id: string;
  status: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  seasonNumber: number | null;
};

function scored(match: OverviewMatch): boolean {
  return (
    match.status === "played" &&
    match.homeScore !== null &&
    match.awayScore !== null &&
    match.homeTeamId !== null &&
    match.awayTeamId !== null
  );
}

/** Newest first: later season, then later Gameweek and so on. */
function newestFirst(a: OverviewMatch, b: OverviewMatch): number {
  return (b.seasonNumber ?? 0) - (a.seasonNumber ?? 0) || compareMatches(b, a);
}

/** The latest `count` played matches, in the order a form strip reads: oldest to latest. */
export function lastPlayed<T extends OverviewMatch>(matches: readonly T[], count: number): T[] {
  return matches.filter(scored).sort(newestFirst).slice(0, count).reverse();
}

/**
 * The club's widest win, home or away. A level score is never a win, even when
 * penalties settled it, which is the rule everywhere else on the site. A tie on
 * margin goes to the higher-scoring match, then the newer.
 */
export function biggestWinOf<T extends OverviewMatch>(
  matches: readonly T[],
  teamId: string,
): T | null {
  let best: T | null = null;
  let bestMargin = 0;
  let bestFor = 0;
  for (const match of matches) {
    if (!scored(match)) continue;
    const home = match.homeTeamId === teamId;
    if (!home && match.awayTeamId !== teamId) continue;
    const gf = (home ? match.homeScore : match.awayScore) ?? 0;
    const ga = (home ? match.awayScore : match.homeScore) ?? 0;
    const margin = gf - ga;
    if (margin <= 0) continue;
    const better =
      best === null ||
      margin > bestMargin ||
      (margin === bestMargin && gf > bestFor) ||
      (margin === bestMargin && gf === bestFor && newestFirst(match, best) < 0);
    if (better) {
      best = match;
      bestMargin = margin;
      bestFor = gf;
    }
  }
  return best;
}

export type PositionPoint = { seasonNumber: number; seasonName: string; rank: number };

/** One league finish per season, oldest first. Cups and unranked seasons are left out. */
export function positionSeries(
  seasons: readonly {
    seasonNumber: number;
    seasonName: string;
    competitionCode: string;
    rank: number | null;
  }[],
): PositionPoint[] {
  const out = new Map<number, PositionPoint>();
  for (const s of seasons) {
    if (s.competitionCode !== "VPL" || s.rank === null) continue;
    out.set(s.seasonNumber, {
      seasonNumber: s.seasonNumber,
      seasonName: s.seasonName,
      rank: s.rank,
    });
  }
  return [...out.values()].sort((a, b) => a.seasonNumber - b.seasonNumber);
}

/** Coordinates for the sparkline: first place at the top, the lowest finish at the bottom. */
export function sparklinePoints(
  series: readonly PositionPoint[],
  width: number,
  height: number,
  pad: number,
): (PositionPoint & { x: number; y: number })[] {
  const ranks = series.map((p) => p.rank);
  const lo = Math.min(...ranks);
  const hi = Math.max(...ranks);
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;
  return series.map((p, i) => ({
    ...p,
    x: series.length === 1 ? width / 2 : pad + (innerW * i) / (series.length - 1),
    y: hi === lo ? height / 2 : pad + (innerH * (p.rank - lo)) / (hi - lo),
  }));
}

/** 1st, 2nd, 3rd, 4th, 11th, 21st. */
export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

export function positionsLabel(series: readonly PositionPoint[]): string {
  return `League finishing position by season: ${series
    .map((p) => `${p.seasonName}, ${ordinal(p.rank)}`)
    .join("; ")}`;
}

export type ScorerRow = {
  player_id: string;
  goals: number;
  assists: number;
  players: { name: string; photo_url: string | null } | null;
};

export type TopScorer = {
  playerId: string;
  name: string;
  photoUrl: string | null;
  goals: number;
};

/** The club's leading scorer across the stat rows given; null when nobody scored. */
export function topScorerOf(rows: readonly ScorerRow[]): TopScorer | null {
  const totals = new Map<string, TopScorer & { assists: number }>();
  for (const row of rows) {
    const entry = totals.get(row.player_id) ?? {
      playerId: row.player_id,
      name: row.players?.name ?? "Unknown player",
      photoUrl: row.players?.photo_url ?? null,
      goals: 0,
      assists: 0,
    };
    entry.goals += row.goals;
    entry.assists += row.assists;
    totals.set(row.player_id, entry);
  }
  const ranked = [...totals.values()]
    .filter((p) => p.goals > 0)
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.name.localeCompare(b.name));
  if (ranked.length === 0) return null;
  const top = ranked[0];
  return { playerId: top.playerId, name: top.name, photoUrl: top.photoUrl, goals: top.goals };
}
