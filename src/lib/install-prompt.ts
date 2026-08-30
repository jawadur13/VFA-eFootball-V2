/**
 * Whether to ask somebody to install the app.
 *
 * The showing is easy; the staying quiet is the part worth getting right, and
 * the part worth testing. A nag that reappears the moment it is waved away is
 * how a site teaches people to dismiss things without reading them.
 *
 * Pure on purpose. The component reads the browser — standalone, pointer,
 * `localStorage` — and hands the answers here; this decides. That keeps every
 * rule below reachable from a test instead of from a phone.
 */

/** Pages looked at before the first ask. Two is a visitor; three is an interest. */
export const VIEWS_BEFORE_ASKING = 3;
/** However many times they have said no, it never sleeps longer than this. */
export const MAX_SNOOZE_DAYS = 3;

const DAY = 86_400_000;

export type InstallState = {
  /** They installed it. Not "declined" — done, and never to be asked again. */
  installed: boolean;
  /** Already running as an installed app, so asking would be absurd. */
  standalone: boolean;
  /** A touch device narrow enough that a home-screen icon makes sense. */
  phone: boolean;
  /** Pages seen, this one included. */
  views: number;
  /** When they last said no, as a timestamp. 0 if never. */
  snoozedAt: number;
  /** How many times they have said no. */
  refusals: number;
  now: number;
};

/**
 * How long a "no" lasts: one day the first time, two the second, three after
 * that and no longer.
 *
 * A ladder rather than a flat wait, because the first refusal is often "not
 * while I am reading this" and the third is closer to a preference. It is
 * capped rather than ended: somebody who says no three times in a week may
 * still want the app in a month, and the alternative — never asking again — is
 * a decision this cannot undo for them.
 */
export function snoozeDays(refusals: number): number {
  return Math.min(Math.max(refusals, 1), MAX_SNOOZE_DAYS);
}

/**
 * The silences, in the order they cost least to check.
 *
 * Note what is *not* here: nothing hides the prompt for someone who simply
 * moved on without answering. Ignoring it is not refusing it, so the next page
 * asks again — the counter only ever gates the first ask.
 */
export function shouldAsk(state: InstallState): boolean {
  if (state.installed) return false;
  if (state.standalone) return false;
  if (!state.phone) return false;
  if (
    state.snoozedAt > 0 &&
    state.now - state.snoozedAt < snoozeDays(state.refusals) * DAY
  )
    return false;
  return state.views >= VIEWS_BEFORE_ASKING;
}

/**
 * What to write down after a refusal. Returned rather than written, so this
 * stays testable and storage stays in one place.
 */
export function afterRefusal(
  refusals: number,
  now: number,
): { refusals: number; snoozedAt: number } {
  return { refusals: refusals + 1, snoozedAt: now };
}
