/**
 * The words the Fixtures tab says after an action (spec A8, X3). Pure, so the
 * counting is tested rather than eyeballed.
 */

type WeekRow = { gameweek_id: string | null; leg: number | null; is_two_legged: boolean };

/**
 * The week a round is in, as far as "Set week" is concerned.
 *
 * Legs are left out — the two legs of a tie are a week apart and keep their
 * own (0028). The tie row itself is read for the week shown (it follows its
 * second leg) but is never written, so it is not in `settable`: that is the
 * number of rows `assignRoundToGameweek` updates (tie_id null, not a tie).
 *
 * `mixed` separates "some here, some there" from "none assigned", which both
 * have no single week but mean different things to the picker.
 */
export function roundWeek(matches: WeekRow[]): {
  currentWeekId: string | null;
  mixed: boolean;
  settable: number;
} {
  const own = matches.filter((m) => m.leg === null);
  const weeks = new Set(own.map((m) => m.gameweek_id));
  return {
    currentWeekId: weeks.size === 1 ? [...weeks][0] : null,
    mixed: weeks.size > 1,
    settable: own.filter((m) => !m.is_two_legged).length,
  };
}

export function weekSetMessage(count: number, cleared: boolean): string {
  const verb = cleared ? "cleared" : "set";
  if (count <= 0) return `Week ${verb}.`;
  return `Week ${verb} for ${count} ${count === 1 ? "match" : "matches"}.`;
}

export type SuccessMessage = string | ((formData: FormData) => string);

export function successText(message: SuccessMessage | undefined, formData: FormData): string | null {
  if (message === undefined) return null;
  return typeof message === "function" ? message(formData) : message;
}
