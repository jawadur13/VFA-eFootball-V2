/**
 * The state of the top progress bar, as a pure function of events.
 *
 * Kept free of React and timers so the rules can be tested: it never goes
 * backwards, it never reaches 100% until told the navigation is over, and
 * "over" without a start is a no-op rather than a flash of bar.
 */
export type ProgressState = {
  status: "idle" | "running" | "finishing";
  /** 0..1, the fraction of the bar's width that is filled. */
  value: number;
};

export const IDLE: ProgressState = { status: "idle", value: 0 };

/** The bar jumps this far the instant a navigation starts, so a click is acknowledged. */
export const START_VALUE = 0.12;
/** The trickle approaches this and never passes it. */
export const CEILING = 0.92;

export function start(state: ProgressState): ProgressState {
  if (state.status === "running") return state;
  return { status: "running", value: START_VALUE };
}

export function trickle(state: ProgressState): ProgressState {
  if (state.status !== "running") return state;
  const next = state.value + (CEILING - state.value) * 0.1;
  return { status: "running", value: Math.min(CEILING, Math.max(state.value, next)) };
}

export function complete(state: ProgressState): ProgressState {
  if (state.status === "idle") return state;
  return { status: "finishing", value: 1 };
}

export function reset(): ProgressState {
  return IDLE;
}
