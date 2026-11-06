/**
 * Fixture scheduling.
 *
 * Pure, and out of the server-action module, so it can be tested directly —
 * a scheduler that quietly drops one team's away fixture is exactly the kind
 * of bug nobody notices until the table looks wrong in week six.
 */

export type Pairing = { home: string; away: string };
export type ScheduledRound = { pairings: Pairing[]; byeTeam: string | null };

/** Stands in for the missing team when the count is odd. */
export const BYE = "__bye__";

/**
 * Circle-method round-robin scheduler.
 *
 * Fixes team[0] and rotates the rest, so every team meets every other exactly
 * once. An odd count gets a BYE marker, which means each team sits out exactly
 * one round rather than one team sitting out repeatedly.
 *
 * Venues follow the standard circle-method orientation: the fixed team
 * alternates by round and every other slot alternates by position. Within one
 * round-robin no team plays more than two home or two away games in a row, and
 * home and away differ by at most one. With an odd count the BYE is the fixed
 * slot, so every real team rotates and alternates strictly.
 *
 * `doubleRound` appends the reverse fixtures as the second half of the season:
 * the first half's rounds in REVERSE order with venues swapped, so the half
 * boundary alternates and no team plays three of the same venue in a row
 * anywhere in the season.
 */
export function roundRobin(teamIds: string[], doubleRound: boolean): ScheduledRound[] {
  if (teamIds.length < 2) return [];
  // The BYE goes first so it is the fixed slot: every real team then rotates.
  const teams = teamIds.length % 2 === 1 ? [BYE, ...teamIds] : [...teamIds];

  const n = teams.length;
  const half = n / 2;
  const rounds: ScheduledRound[] = [];
  const rotating = teams.slice(1);

  for (let r = 0; r < n - 1; r++) {
    const order = [teams[0], ...rotating];
    const pairings: Pairing[] = [];
    let roundBye: string | null = null;

    for (let i = 0; i < half; i++) {
      const a = order[i];
      const b = order[n - 1 - i];
      if (a === BYE || b === BYE) {
        roundBye = a === BYE ? b : a;
        continue;
      }
      const aHome = i === 0 ? r % 2 === 0 : i % 2 === 1;
      pairings.push(aHome ? { home: a, away: b } : { home: b, away: a });
    }

    rounds.push({ pairings, byeTeam: roundBye });
    rotating.unshift(rotating.pop()!);
  }

  if (!doubleRound) return rounds;

  return [
    ...rounds,
    ...[...rounds].reverse().map((round) => ({
      pairings: round.pairings.map((p) => ({ home: p.away, away: p.home })),
      byeTeam: round.byeTeam,
    })),
  ];
}
