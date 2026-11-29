/**
 * Friendly matches (migration 0057): their shape and every number built from
 * them. Pure, so it is unit-tested; src/server/public/friendlies.ts reads the
 * rows, the pages lay them out.
 *
 * Friendlies never enter a competition (no table, no competition leaderboard,
 * no records). The club, player, manager and head-to-head views count them by
 * default, with a switch for official or friendly only (`Scope`).
 */
import { byOpponent, tally, type OpponentRecord, type SidedMatch, type Tally } from "./head-to-head";

export type FriendlyStatus = "scheduled" | "played" | "postponed";

export type FriendlyClub = { teamId: string; name: string; shortName: string | null; slug: string | null; logoUrl: string | null };

export type Friendly = {
  id: string;
  seasonId: string;
  seasonName: string;
  seasonNumber: number;
  kickoffAt: string | null;
  status: FriendlyStatus;
  home: FriendlyClub;
  away: FriendlyClub;
  homeScore: number | null;
  awayScore: number | null;
  motm: { id: string; name: string; photoUrl: string | null; teamId: string | null } | null;
  note: string | null;
  createdAt: string;
};

export type FriendlyStatRow = {
  friendlyId: string;
  teamId: string;
  playerId: string;
  playerName: string;
  photoUrl: string | null;
  goals: number;
  assists: number;
};

export type FriendlyData = { friendlies: Friendly[]; stats: FriendlyStatRow[] };

/** All counts both; the other two count one kind each. */
export type Scope = "all" | "official" | "friendly";
export const SCOPES: Scope[] = ["all", "official", "friendly"];
export const SCOPE_LABEL: Record<Scope, string> = { all: "All", official: "Official", friendly: "Friendly" };

export const isPlayed = (f: Friendly) => f.status === "played" && f.homeScore !== null && f.awayScore !== null;

/** A friendly as the head-to-head helpers see a match. */
export function toSided(f: Friendly): SidedMatch {
  return {
    homeTeamId: f.home.teamId,
    awayTeamId: f.away.teamId,
    homeName: f.home.name,
    awayName: f.away.name,
    homeSlug: f.home.slug,
    awaySlug: f.away.slug,
    homeLogo: f.home.logoUrl,
    awayLogo: f.away.logoUrl,
    homeScore: f.homeScore,
    awayScore: f.awayScore,
    status: f.status,
  };
}

const when = (f: Friendly) => (f.kickoffAt ? Date.parse(f.kickoffAt) : Date.parse(f.createdAt));

/** Still to play, soonest first (no date last), and played, latest first. */
export function splitFriendlies(list: Friendly[]): { upcoming: Friendly[]; results: Friendly[] } {
  const upcoming = list
    .filter((f) => !isPlayed(f))
    .sort((a, b) => (a.kickoffAt ? 0 : 1) - (b.kickoffAt ? 0 : 1) || when(a) - when(b));
  const results = list.filter(isPlayed).sort((a, b) => when(b) - when(a));
  return { upcoming, results };
}

export const involving = (list: Friendly[], teamId: string) =>
  list.filter((f) => f.home.teamId === teamId || f.away.teamId === teamId);

export const between = (list: Friendly[], a: string, b: string) =>
  list.filter((f) => (f.home.teamId === a && f.away.teamId === b) || (f.home.teamId === b && f.away.teamId === a));

/** A club's friendly W-D-L and goals. */
export const friendlyTally = (list: Friendly[], teamId: string): Tally => tally(list.map(toSided), teamId);

/** A club's friendly record against each opponent. */
export const friendlyOpponents = (list: Friendly[], teamId: string): OpponentRecord[] =>
  byOpponent(list.map(toSided), teamId);

/** Two tallies added (official + friendly = all). */
export function addTally(a: Tally, b: Tally): Tally {
  return {
    played: a.played + b.played,
    won: a.won + b.won,
    drawn: a.drawn + b.drawn,
    lost: a.lost + b.lost,
    goalsFor: a.goalsFor + b.goalsFor,
    goalsAgainst: a.goalsAgainst + b.goalsAgainst,
  };
}

/** Per-opponent records merged (official + friendly), most played first, then name. */
export function mergeOpponents(a: OpponentRecord[], b: OpponentRecord[]): OpponentRecord[] {
  const rows = new Map(a.map((r) => [r.teamId, { ...r }]));
  for (const r of b) {
    const row = rows.get(r.teamId);
    if (row) Object.assign(row, addTally(row, r));
    else rows.set(r.teamId, { ...r });
  }
  return [...rows.values()].sort((x, y) => y.played - x.played || x.name.localeCompare(y.name));
}

export type FriendlyLeader = { playerId: string; playerName: string; photoUrl: string | null; teamId: string; goals: number; assists: number };

/** Goals and assists per player across the given friendlies' stat rows, best scorers first. */
export function friendlyLeaders(stats: FriendlyStatRow[]): FriendlyLeader[] {
  const rows = new Map<string, FriendlyLeader>();
  for (const s of stats) {
    const row = rows.get(s.playerId) ?? { playerId: s.playerId, playerName: s.playerName, photoUrl: s.photoUrl, teamId: s.teamId, goals: 0, assists: 0 };
    row.goals += s.goals;
    row.assists += s.assists;
    rows.set(s.playerId, row);
  }
  return [...rows.values()].sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.playerName.localeCompare(b.playerName));
}

/** One player's friendly goals, assists and player-of-the-match awards, optionally in one season. */
export function playerFriendlyTotals(data: FriendlyData, playerId: string, seasonId?: string) {
  const inSeason = new Set(data.friendlies.filter((f) => !seasonId || f.seasonId === seasonId).map((f) => f.id));
  let goals = 0;
  let assists = 0;
  for (const s of data.stats) {
    if (s.playerId !== playerId || !inSeason.has(s.friendlyId)) continue;
    goals += s.goals;
    assists += s.assists;
  }
  const motm = data.friendlies.filter((f) => inSeason.has(f.id) && isPlayed(f) && f.motm?.id === playerId).length;
  return { goals, assists, motm };
}

/** The scorers of one friendly, by side, best first. */
export function friendlyScorers(stats: FriendlyStatRow[], f: Friendly) {
  const mine = stats.filter((s) => s.friendlyId === f.id && (s.goals > 0 || s.assists > 0));
  const side = (teamId: string) =>
    mine.filter((s) => s.teamId === teamId).sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.playerName.localeCompare(b.playerName));
  return { home: side(f.home.teamId), away: side(f.away.teamId) };
}

/**
 * A manager's friendly record: friendlies of each club they ran, in the seasons
 * they ran it (manager-tenure's rule). For the club they run now, every season
 * after the last one on record counts too: friendlies are played between
 * seasons, before the next one is "current".
 */
export function managerFriendlyTally(
  list: Friendly[],
  clubs: { teamId: string; seasons: number[]; current: boolean }[],
): Tally {
  let t: Tally = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 };
  for (const club of clubs) {
    const held = new Set(club.seasons);
    const after = club.seasons.length ? Math.max(...club.seasons) : -Infinity;
    const mine = involving(list, club.teamId).filter(
      (f) => held.has(f.seasonNumber) || (club.current && f.seasonNumber > after),
    );
    t = addTally(t, friendlyTally(mine, club.teamId));
  }
  return t;
}

/**
 * What the home page shows: the next friendlies and the latest results, at
 * most `max` in all. Three of each, and when one side has fewer, the other
 * fills the rest.
 */
export function homeFriendlies(list: Friendly[], max = 6) {
  const { upcoming, results } = splitFriendlies(list);
  const half = Math.floor(max / 2);
  const resultsShown = Math.min(results.length, Math.max(half, max - upcoming.length));
  const upcomingShown = Math.min(upcoming.length, max - resultsShown);
  return { upcoming: upcoming.slice(0, upcomingShown), results: results.slice(0, resultsShown), total: list.length };
}
