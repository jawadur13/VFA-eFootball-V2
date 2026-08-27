/**
 * What a squad screen should say out loud.
 *
 * Two shirts with the same number save without complaint — that is deliberate,
 * because a draft is a night of fast typing and a form that refuses the second
 * number 10 loses the player rather than the clash. The cost of allowing it is
 * that somebody has to notice, so noticing is this module's job.
 *
 * Pure, so both the admin builder and the manager's own squad page can say the
 * same thing without either of them owning the rule.
 */

export const CAPTAIN_RANKS = [1, 2, 3, 4, 5] as const;
export type CaptainRank = (typeof CAPTAIN_RANKS)[number];

/** What the armband is called, in full and on a badge. */
const TITLES: Record<CaptainRank, [string, string]> = {
  1: ["Captain", "C"],
  2: ["Vice captain", "VC"],
  3: ["Third captain", "3C"],
  4: ["Fourth captain", "4C"],
  5: ["Fifth captain", "5C"],
};

export function captainTitle(rank: number | null | undefined): string | null {
  return rank && rank in TITLES ? TITLES[rank as CaptainRank][0] : null;
}

/** The short form, for a badge beside a name. */
export function captainBadge(rank: number | null | undefined): string | null {
  return rank && rank in TITLES ? TITLES[rank as CaptainRank][1] : null;
}

export function isCaptainRank(value: unknown): value is CaptainRank {
  return CAPTAIN_RANKS.includes(value as CaptainRank);
}

/**
 * Read a shirt number off a form.
 *
 * Empty means "no number", which is a real answer — plenty of squads are
 * entered before the numbers are decided. Anything else has to be 1–99.
 */
export function parseJersey(raw: string): { value: number | null } | { error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };

  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 99) {
    return { error: "A shirt number is between 1 and 99." };
  }
  return { value: parsed };
}

type Numbered = { jerseyNo: number | null };

/** Every number worn by more than one player, low to high. */
export function sharedNumbers(squad: Numbered[]): number[] {
  const count = new Map<number, number>();
  for (const player of squad) {
    if (player.jerseyNo === null) continue;
    count.set(player.jerseyNo, (count.get(player.jerseyNo) ?? 0) + 1);
  }
  return [...count.entries()]
    .filter(([, n]) => n > 1)
    .map(([number]) => number)
    .sort((a, b) => a - b);
}

/**
 * The sentence to show above a squad, or nothing at all.
 *
 * Deliberately not an error: it names what is shared and leaves the decision
 * where it belongs.
 */
export function jerseyWarning(squad: Numbered[]): string | null {
  const shared = sharedNumbers(squad);
  if (shared.length === 0) return null;

  const numbers = shared.map((n) => `#${n}`);
  const list =
    numbers.length === 1
      ? numbers[0]
      : `${numbers.slice(0, -1).join(", ")} and ${numbers.at(-1)}`;

  return shared.length === 1
    ? `Two players are wearing ${list}.`
    : `More than one player is wearing ${list}.`;
}
