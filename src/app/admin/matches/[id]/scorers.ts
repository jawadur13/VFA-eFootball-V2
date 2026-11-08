/**
 * The scorers editor (spec A5), as pure logic: steppers, the rows to save and
 * in what order, the checklist, and the one toast that sums a save up.
 */

export type StatLine = { goals: number; assists: number };

export type SquadPlayer = {
  id: string;
  name: string;
  team_id: string;
  team_name: string;
};

/** A stepper's ceiling. Nobody scores 99 in a match; it only stops runaway taps. */
export const STAT_MAX = 99;

export const ZERO: StatLine = { goals: 0, assists: 0 };

export const sameLine = (a: StatLine, b: StatLine) =>
  a.goals === b.goals && a.assists === b.assists;

/** One tap on a stepper: a new line, clamped to 0…STAT_MAX. */
export function stepLine(line: StatLine, field: keyof StatLine, delta: number): StatLine {
  const value = Math.min(STAT_MAX, Math.max(0, line[field] + delta));
  return { ...line, [field]: value };
}

/** Every player in both squads, with what is already saved for them (0/0 if nothing). */
export function startingLines(
  players: SquadPlayer[],
  existing: Record<string, StatLine>,
): Record<string, StatLine> {
  const lines: Record<string, StatLine> = {};
  for (const player of players) {
    const saved = existing[player.id];
    lines[player.id] = saved ? { goals: saved.goals, assists: saved.assists } : { ...ZERO };
  }
  return lines;
}

/**
 * The order to save changed rows in: falling goal counts first.
 *
 * The server refuses a goal that would take a club past its score, checking
 * against what is already stored. Moving a goal from one player to another is
 * then only possible if the one losing it is saved first, so every row whose
 * goals go down goes before every row whose goals go up. Otherwise the order
 * the rows were given in is kept.
 */
export function saveOrder(
  ids: string[],
  values: Record<string, StatLine>,
  stored: Record<string, StatLine>,
): string[] {
  const delta = (id: string) => (values[id]?.goals ?? 0) - (stored[id]?.goals ?? 0);
  return ids
    .map((id, index) => ({ id, index, d: delta(id) }))
    .sort((a, b) => Math.sign(a.d) - Math.sign(b.d) || a.index - b.index)
    .map((row) => row.id);
}

/** The FormData `savePlayerStat` reads. 0/0 deletes the row on the server. */
export function statFormFields(
  matchId: string,
  competitionId: string,
  player: SquadPlayer,
  line: StatLine,
): Record<string, string> {
  return {
    match_id: matchId,
    competition_id: competitionId,
    player_id: player.id,
    team_id: player.team_id,
    goals: String(line.goals),
    assists: String(line.assists),
  };
}

/**
 * Saved rows for players who are not in either squad as the match saw it.
 *
 * Archive matches have them: a player who moved clubs with no membership
 * recorded for that Gameweek is missing from `players_at_match`, but his
 * goals are still on the match. They are listed, counted in the tally and
 * can be taken away — never hidden, or the tally would contradict the data.
 * The club is the one the row was filed under.
 */
export function outsideSquads(
  stats: { player_id: string; team_id: string; name: string | null }[],
  squad: { id: string }[],
  clubName: (teamId: string) => string,
): SquadPlayer[] {
  const inSquad = new Set(squad.map((p) => p.id));
  return stats
    .filter((row) => !inSquad.has(row.player_id))
    .map((row) => ({
      id: row.player_id,
      name: row.name ?? "Unknown player",
      team_id: row.team_id,
      team_name: clubName(row.team_id),
    }));
}

/** Players whose name contains the query, ignoring case and accents. */
export function filterSquad<T extends { name: string }>(players: T[], query: string): T[] {
  const fold = (text: string) =>
    text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const q = fold(query);
  if (!q) return players;
  return players.filter((p) => fold(p.name).includes(q));
}

/** The two squads, home first, in the order the players were given. */
export function splitSquads<T extends { team_id: string }>(
  players: T[],
  homeTeamId: string | null,
  awayTeamId: string | null,
): { home: T[]; away: T[] } {
  return {
    home: players.filter((p) => p.team_id === homeTeamId),
    away: players.filter((p) => p.team_id === awayTeamId),
  };
}

/**
 * Players grouped by club for the man-of-the-match list: the clubs in `order`
 * first (home, then away), then any other club in the order it first appears.
 */
export function clubGroups<T extends { team_id: string; team_name: string }>(
  players: T[],
  order: string[],
): { teamId: string; teamName: string; players: T[] }[] {
  const groups = new Map<string, { teamId: string; teamName: string; players: T[] }>();
  for (const teamId of order) {
    groups.set(teamId, { teamId, teamName: "", players: [] });
  }
  for (const player of players) {
    const group = groups.get(player.team_id) ?? {
      teamId: player.team_id,
      teamName: "",
      players: [],
    };
    group.teamName = player.team_name;
    group.players.push(player);
    groups.set(player.team_id, group);
  }
  return [...groups.values()].filter((g) => g.players.length > 0);
}

export type ScorerTally = {
  homeGoals: number;
  awayGoals: number;
  /** Goals across both squads. */
  goals: number;
  assists: number;
  /** The score's goal count, or null with no score. */
  expected: number | null;
  /** Players with a goal or an assist. */
  scorers: number;
  /** One sentence per club whose scorers disagree with its score; empty when they agree. */
  warnings: string[];
};

/** What the scorers add up to, against the score. Warns; never blocks. */
export function tallyScorers({
  lines,
  players,
  homeTeamId,
  awayTeamId,
  homeName,
  awayName,
  homeScore,
  awayScore,
}: {
  lines: Record<string, StatLine>;
  players: SquadPlayer[];
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeName: string;
  awayName: string;
  homeScore: number | null;
  awayScore: number | null;
}): ScorerTally {
  let homeGoals = 0;
  let awayGoals = 0;
  let assists = 0;
  let scorers = 0;
  for (const player of players) {
    const line = lines[player.id];
    if (!line) continue;
    if (player.team_id === homeTeamId) homeGoals += line.goals;
    else if (player.team_id === awayTeamId) awayGoals += line.goals;
    assists += line.assists;
    if (line.goals > 0 || line.assists > 0) scorers += 1;
  }

  const warnings: string[] = [];
  const check = (name: string, scored: number | null, recorded: number) => {
    if (scored === null || scored === recorded) return;
    const goals = (n: number) => `${n} ${n === 1 ? "goal" : "goals"}`;
    warnings.push(
      recorded > scored
        ? `${name} scored ${goals(scored)}, but ${goals(recorded)} are given to scorers.`
        : `${name} scored ${goals(scored)}; ${goals(recorded)} given to scorers so far.`,
    );
  };
  check(homeName, homeScore, homeGoals);
  check(awayName, awayScore, awayGoals);

  return {
    homeGoals,
    awayGoals,
    goals: homeGoals + awayGoals,
    assists,
    expected: homeScore === null || awayScore === null ? null : homeScore + awayScore,
    scorers,
    warnings,
  };
}

/** The checklist at the top of the match page: Score ✓ · MOTM ✓/— · Scorers g/total. */
export function resultChecklist({
  status,
  homeScore,
  awayScore,
  motm,
  goalsRecorded,
}: {
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  motm: boolean;
  goalsRecorded: number;
}) {
  const scored = status === "played" && homeScore !== null && awayScore !== null;
  const total = scored ? homeScore + awayScore : null;
  return {
    score: scored,
    motm,
    goals: goalsRecorded,
    total,
    scorersDone: total !== null && goalsRecorded === total,
  };
}

/** The one toast after a save: "Saved 3 scorers" or "Saved 2 of 3 — 1 failed: …". */
export function saveSummary(
  results: { name: string; error: string | null }[],
): { ok: boolean; message: string } {
  const failed = results.filter((r) => r.error !== null);
  const saved = results.length - failed.length;
  const noun = (n: number) => (n === 1 ? "scorer" : "scorers");
  if (failed.length === 0) {
    return { ok: true, message: `Saved ${saved} ${noun(saved)}` };
  }
  const reasons = failed.map((r) => `${r.name}: ${r.error}`).join("; ");
  return {
    ok: false,
    message: `Saved ${saved} of ${results.length} — ${failed.length} failed: ${reasons}`,
  };
}
