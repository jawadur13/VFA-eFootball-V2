/**
 * Pull to refresh, the arithmetic (spec §4.3, Task 3D): which screens have
 * it, when a touch may start a pull, how far the indicator follows the
 * finger, and when letting go refreshes. Pure; PullToRefresh wires it up.
 */

/** How far the indicator must travel (after resistance) for a refresh. */
export const PULL_THRESHOLD = 70;

/** The indicator never travels further than this, however far the finger goes. */
export const PULL_MAX = 120;

/** The spinner shows at least this long, so a refresh from the cache is still seen. */
export const PULL_MIN_SPIN_MS = 600;

/** Movement before the gesture decides whether it is a pull at all. */
export const PULL_SLOP = 8;

/** The screens that refresh on a pull: live data, worth re-asking for. */
export function hasPullToRefresh(pathname: string): boolean {
  const p = `/${pathname.split("/").filter(Boolean).join("/")}`;
  return (
    p === "/matchday" ||
    p === "/standings" ||
    p === "/auction" ||
    p === "/dashboard/auction" ||
    /^\/matches\/[^/]+$/.test(p)
  );
}

/**
 * The indicator's travel for a finger moved `dy` pixels down: one to one at
 * first, then heavier, approaching PULL_MAX. The curve is
 * `max * (1 - e^(-dy / max))`, so it is smooth, monotonic and never reaches
 * the cap. 70px of travel takes about 105px of finger.
 */
export function pullDistance(dy: number): number {
  if (dy <= 0) return 0;
  return PULL_MAX * (1 - Math.exp(-dy / PULL_MAX));
}

/** 0 → 1 as the pull approaches the threshold (the indicator's fill and turn). */
export function pullProgress(distance: number): number {
  return Math.max(0, Math.min(1, distance / PULL_THRESHOLD));
}

/** Letting go here refreshes. */
export function releaseRefreshes(distance: number): boolean {
  return distance >= PULL_THRESHOLD;
}

export type ReleaseAction = "none" | "refresh" | "still-offline";

/**
 * What letting go does. Short of the threshold, nothing. Past it, a refresh,
 * except offline: there `router.refresh()` can't fetch the payload and Next
 * falls back to a full page load, which lands on the browser's own offline
 * page. So offline it only says so (the same rule as the offline notice's
 * Retry, `retryAction` in src/lib/online-status.ts).
 */
export function releaseAction(distance: number, online: boolean): ReleaseAction {
  if (!releaseRefreshes(distance)) return "none";
  return online ? "refresh" : "still-offline";
}

export type PullStart = {
  /** The page's scroll position when the finger came down. */
  scrollY: number;
  /** The touch began inside `data-no-ptr`, a dialog or sheet, a form field, or a sideways scroller. */
  excluded: boolean;
  /** A sheet or dialog is open over the page. */
  overlayOpen: boolean;
  /** More than one finger is down. */
  multiTouch: boolean;
};

/** A touch can become a pull only at the very top, on the page itself. */
export function canStartPull(s: PullStart): boolean {
  return s.scrollY <= 0 && !s.excluded && !s.overlayOpen && !s.multiTouch;
}

export type Axis = "pending" | "pull" | "ignore";

/**
 * After the finger has moved (dx, dy) from where it came down: still
 * undecided, a pull (mostly downward), or not ours (upward, sideways).
 */
export function decideAxis(dx: number, dy: number): Axis {
  if (Math.hypot(dx, dy) < PULL_SLOP) return "pending";
  return dy > 0 && dy > Math.abs(dx) ? "pull" : "ignore";
}
