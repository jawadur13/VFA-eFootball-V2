/**
 * Who has the better of whom.
 *
 * Two questions, one rule: a match counts for the club that scored more goals
 * in it, and a level score is a draw even when penalties settled the tie. That
 * is the same rule the all-time record uses, and the two would look like a bug
 * side by side if they disagreed — the shoot-out is named against the meeting
 * that needed one rather than being folded into the win column.
 *
 * Pure, and over the matches a page has already loaded: the club page holds
 * every match a club has played, so its record against all thirty-odd
 * opponents costs nothing but this pass.
 */

export type SidedMatch = {
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeName: string | null;
  awayName: string | null;
  homeSlug: string | null;
  awaySlug: string | null;
  homeLogo: string | null;
  awayLogo: string | null;
  homeScore: number | null;
  awayScore: number | null;
  status: string;
};

export type Tally = {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
};

export type OpponentRecord = Tally & {
  teamId: string;
  name: string;
  slug: string | null;
  logo: string | null;
};

const blank = (): Tally => ({
  played: 0,
  won: 0,
  drawn: 0,
  lost: 0,
  goalsFor: 0,
  goalsAgainst: 0,
});

/** A match only counts once both scores are on record. */
function counts(match: SidedMatch): boolean {
  return (
    match.status === "played" &&
    match.homeScore !== null &&
    match.awayScore !== null &&
    match.homeTeamId !== null &&
    match.awayTeamId !== null
  );
}

function add(tally: Tally, scored: number, conceded: number) {
  tally.played++;
  tally.goalsFor += scored;
  tally.goalsAgainst += conceded;
  if (scored > conceded) tally.won++;
  else if (scored < conceded) tally.lost++;
  else tally.drawn++;
}

/** One club's record in a set of matches — every one of which it played in. */
export function tally(matches: SidedMatch[], teamId: string): Tally {
  const result = blank();
  for (const match of matches) {
    if (!counts(match)) continue;
    const home = match.homeTeamId === teamId;
    const away = match.awayTeamId === teamId;
    if (!home && !away) continue;
    add(
      result,
      (home ? match.homeScore : match.awayScore) ?? 0,
      (home ? match.awayScore : match.homeScore) ?? 0,
    );
  }
  return result;
}

/** Only the meetings between these two, newest first as they arrived. */
export function meetings(
  matches: SidedMatch[],
  teamId: string,
  opponentId: string,
): SidedMatch[] {
  return matches.filter(
    (match) =>
      (match.homeTeamId === teamId && match.awayTeamId === opponentId) ||
      (match.homeTeamId === opponentId && match.awayTeamId === teamId),
  );
}

/**
 * A club's record against every club it has met, most-played first.
 *
 * The alternative — a dropdown of opponents — asks you to guess who is worth
 * comparing before it will tell you anything. This shows the lot and lets the
 * rivalry stand out on its own.
 */
export function byOpponent(matches: SidedMatch[], teamId: string): OpponentRecord[] {
  const rows = new Map<string, OpponentRecord>();

  for (const match of matches) {
    if (!counts(match)) continue;
    const home = match.homeTeamId === teamId;
    const away = match.awayTeamId === teamId;
    if (!home && !away) continue;

    const opponentId = (home ? match.awayTeamId : match.homeTeamId) as string;
    let row = rows.get(opponentId);
    if (!row) {
      row = {
        teamId: opponentId,
        name: (home ? match.awayName : match.homeName) ?? "Unknown club",
        slug: home ? match.awaySlug : match.homeSlug,
        logo: home ? match.awayLogo : match.homeLogo,
        ...blank(),
      };
      rows.set(opponentId, row);
    }

    add(
      row,
      (home ? match.homeScore : match.awayScore) ?? 0,
      (home ? match.awayScore : match.homeScore) ?? 0,
    );
  }

  return [...rows.values()].sort(
    (a, b) => b.played - a.played || a.name.localeCompare(b.name),
  );
}
