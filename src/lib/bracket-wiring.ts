/**
 * Is it safe to send this match's winner into that slot? (audit DOM-8)
 *
 * The advancement trigger follows `next_match_id` blindly, so a bad wire is a
 * bad bracket: a match feeding itself, a loop that bounces a winner back up
 * the bracket, a winner carried into another competition, into one leg of a
 * tie (which the tie's own clubs then overwrite), or into a slot another match
 * already fills — whichever result is saved last silently wins it.
 *
 * Pure, so the rules are tested here and the action only has to load rows.
 */
import { isLeg, type TieShaped } from "./tie";

export type WiringMatch = TieShaped & {
  id: string;
  competitionId: string;
  nextMatchId: string | null;
  nextSlot: string | null;
};

export type Slot = "home" | "away";

/** A plain sentence saying why the wiring is refused, or null when it is fine. */
export function validateWiring(
  matches: readonly WiringMatch[],
  sourceId: string,
  targetId: string | null,
  slot: Slot | null,
): string | null {
  const byId = new Map(matches.map((m) => [m.id, m]));
  const source = byId.get(sourceId);
  if (!source) return "That match was not found.";

  // Taking a wire out is always allowed.
  if (targetId === null) return null;
  if (slot === null) return "Choose home or away for the slot.";

  if (targetId === sourceId) return "A match cannot feed itself.";

  const target = byId.get(targetId);
  if (!target) return "The match it advances to was not found.";

  if (target.competitionId !== source.competitionId) {
    return "A winner cannot advance into another competition.";
  }
  if (isLeg(target)) {
    return "Wire the winner into the tie, not one of its legs.";
  }
  if (isLeg(source)) {
    return "A leg does not advance anyone. Wire the tie instead.";
  }

  const other = matches.find(
    (m) => m.id !== sourceId && m.nextMatchId === targetId && m.nextSlot === slot,
  );
  if (other) {
    return `The ${slot} slot of that match is already fed by another match. Unwire that one first.`;
  }

  // Walk forward from the target; reaching the source means a loop.
  const seen = new Set<string>();
  let at: string | null = targetId;
  while (at !== null && !seen.has(at)) {
    if (at === sourceId) {
      return "That would make the bracket loop back on itself.";
    }
    seen.add(at);
    at = byId.get(at)?.nextMatchId ?? null;
  }

  return null;
}
