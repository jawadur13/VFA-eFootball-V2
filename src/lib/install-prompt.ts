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

/**
 * How long somebody stays on a page before being asked.
 *
 * A page-view counter was the obvious gate and the wrong one: it cannot tell a
 * reader from a bounce, and it made the third page special for no reason a
 * visitor could feel. Five seconds on any page is the same signal, sooner —
 * long enough that somebody who opened the wrong link is already gone.
 */
export const DWELL_MS = 5000;

const MINUTE = 60_000;

/**
 * What a "no" buys, by how many times they have said it.
 *
 * Thirty minutes, an hour, three hours — and three hours from then on. Short,
 * because this is a nudge and not a decision anyone should have to make once
 * and for ever; a ladder, because the first refusal is often "not while I am
 * reading this" and the third is closer to a preference.
 */
const SNOOZE_LADDER_MS = [30 * MINUTE, 60 * MINUTE, 180 * MINUTE];

/** However many times they have said no, it never sleeps longer than this. */
export const MAX_SNOOZE_MS = SNOOZE_LADDER_MS[SNOOZE_LADDER_MS.length - 1];

export type InstallState = {
  /** They installed it. Not "declined" — done, and never to be asked again. */
  installed: boolean;
  /** Already running as an installed app, so asking would be absurd. */
  standalone: boolean;
  /** A touch device narrow enough that a home-screen icon makes sense. */
  phone: boolean;
  /** Five seconds have passed on this page. */
  settled: boolean;
  /** When they last said no, as a timestamp. 0 if never. */
  snoozedAt: number;
  /** How many times they have said no. */
  refusals: number;
  now: number;
};

/** How long the nth refusal keeps it quiet. */
export function snoozeMs(refusals: number): number {
  const rung = Math.max(refusals, 1) - 1;
  return SNOOZE_LADDER_MS[Math.min(rung, SNOOZE_LADDER_MS.length - 1)];
}

/**
 * The silences, in the order they cost least to check.
 *
 * Note what is *not* here, and is the point of the whole design: **only the ✕
 * counts as a no.** Scrolling past it, navigating away, cancelling the
 * browser's own install dialog — none of those record a refusal, so none of
 * them start a snooze, and the next page asks again once they settle on it.
 * There is exactly one way to say no and it is the one that looks like one.
 */
export function shouldAsk(state: InstallState): boolean {
  if (state.installed) return false;
  if (state.standalone) return false;
  if (!state.phone) return false;
  if (state.snoozedAt > 0 && state.now - state.snoozedAt < snoozeMs(state.refusals))
    return false;
  return state.settled;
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
