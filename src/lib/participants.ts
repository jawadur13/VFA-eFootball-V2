/**
 * Working out what a saved participant list actually changes.
 *
 * The picker submits the whole intended list rather than one club at a time,
 * so the action has to reconcile it against what is already enrolled. That
 * reconciliation is the part that can be silently wrong — enrol a club twice,
 * or drop one the admin never touched — and it is pure, so it is tested here
 * rather than by clicking.
 */

export type Enrolment = { id: string; teamId: string };

export type ParticipantPlan = {
  /** Team ids to enrol. */
  toAdd: string[];
  /** Enrolment rows to delete, subject to the fixtures guard. */
  toRemove: Enrolment[];
};

export function planParticipants(
  current: Enrolment[],
  wanted: Iterable<string>,
): ParticipantPlan {
  // A club ticked twice is still one club; the form can repeat a value.
  const target = new Set(wanted);
  const enrolled = new Set(current.map((row) => row.teamId));

  return {
    toAdd: [...target].filter((teamId) => !enrolled.has(teamId)),
    toRemove: current.filter((row) => !target.has(row.teamId)),
  };
}

/**
 * Which clubs the picker should offer.
 *
 * An inactive club is not a candidate for a new season — that is what making
 * one inactive is *for*, and what it did not do until now: every club ever
 * created was offered, and "Select all" ticked the lot.
 *
 * The exception is the one that matters. A club already enrolled that has
 * since gone inactive stays on the list. Saving writes exactly what is ticked,
 * so leaving it out would quietly drop it from a competition it is really in,
 * and nobody would see that happen.
 */
export function participantCandidates<T extends { id: string; status?: string }>(
  teams: T[],
  enrolled: ReadonlySet<string>,
): { candidates: T[]; hidden: number } {
  const candidates = teams.filter(
    (team) => team.status !== "retired" || enrolled.has(team.id),
  );
  return { candidates, hidden: teams.length - candidates.length };
}
