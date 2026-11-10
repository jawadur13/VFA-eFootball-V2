const DENSE = [/^\/standings$/, /^\/stats$/, /^\/auction$/, /^\/seasons\/[^/]+\/(standings|stats)$/];
/** Pages whose tables the floating chat button would cover on a phone. */
export const chatLauncherHidden = (pathname: string) => DENSE.some((r) => r.test(pathname));

/** Below this the launcher always shows: the page has barely moved. */
const TOP = 120;
/** Scroll steps smaller than this are jitter (a resting thumb, the end of momentum). */
const DELTA = 8;

/**
 * Whether the launcher is slid away after the page scrolls to `y`. It hides on
 * a scroll down and returns on a scroll up, ignoring moves under 8px so it
 * doesn't flicker; `last` only advances on a move that counts.
 */
export function scrollAway(
  prev: { last: number; away: boolean },
  y: number,
): { last: number; away: boolean } {
  if (y <= TOP) return { last: y, away: false };
  if (Math.abs(y - prev.last) < DELTA) return prev;
  return { last: y, away: y > prev.last };
}
