/**
 * Whether to ask somebody to install the app.
 *
 * The showing is easy; the staying quiet is the part worth getting right, and
 * the part worth testing. A nag that reappears after a "no" is how a site
 * teaches people to dismiss things without reading them.
 *
 * Pure on purpose. The component reads the browser — standalone, pointer,
 * `localStorage` — and hands the answers here; this decides. That keeps every
 * rule below reachable from a test instead of from a phone.
 */

/** Pages looked at before asking. Two is a visitor; three is an interest. */
export const VIEWS_BEFORE_ASKING = 3;
/** How long a "not now" lasts. */
export const SNOOZE_DAYS = 14;
/** How many "not now"s before it is a "no". */
export const REFUSALS_BEFORE_GIVING_UP = 3;

const DAY = 86_400_000;

export type InstallState = {
  /** Already running as an installed app. */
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
 * The four silences, in the order they cost least to check.
 *
 * `standalone` first because it is the one that would be absurd: asking
 * somebody to install the thing they have installed and are looking at.
 */
export function shouldAsk(state: InstallState): boolean {
  if (state.standalone) return false;
  if (!state.phone) return false;
  if (state.refusals >= REFUSALS_BEFORE_GIVING_UP) return false;
  if (state.snoozedAt > 0 && state.now - state.snoozedAt < SNOOZE_DAYS * DAY) return false;
  return state.views >= VIEWS_BEFORE_ASKING;
}

/**
 * What to write down after a refusal.
 *
 * `permanent` is the difference between the browser's own dialog being
 * cancelled — which is a "not now" like any other — and somebody having had
 * enough. Returning the numbers rather than writing them keeps this testable
 * and keeps storage in one place.
 */
export function afterRefusal(
  refusals: number,
  now: number,
  permanent = false,
): { refusals: number; snoozedAt: number } {
  return {
    refusals: permanent ? REFUSALS_BEFORE_GIVING_UP : refusals + 1,
    snoozedAt: now,
  };
}
