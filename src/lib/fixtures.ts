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
 * one round rather than one team sitting out repeatedly. Home and away
 * alternate by round to keep the split even.
 *
 * `doubleRound` appends the reverse fixtures as the second half of the season.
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
    ...rounds.map((round) => ({
      pairings: round.pairings.map((p) => ({ home: p.away, away: p.home })),
      byeTeam: round.byeTeam,
    })),
  ];
}
