/**
 * Which element a touch "presses" in the app shell (Task 3D, spec §4.3 Touch
 * feedback). Pure, so the rule is testable without a DOM.
 */

/** Wider than this is a card or a panel, not a button: it is never scaled. */
export const PRESS_MAX_WIDTH = 480;

/** What a press candidate looks like, as far as the rule cares. */
export type PressCandidate = {
  width: number;
  disabled: boolean;
  noPress: boolean;
};

/** True when the element gets the pressed state (scale + tint). */
export function pressable(el: PressCandidate | null): boolean {
  if (el === null) return false;
  if (el.disabled || el.noPress) return false;
  return el.width > 0 && el.width <= PRESS_MAX_WIDTH;
}

/** A touch that moves further than this is a scroll, not a press. */
export const PRESS_SLOP = 10;

/** True once the finger has travelled far enough to cancel the press. */
export function movedTooFar(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) > PRESS_SLOP;
}
