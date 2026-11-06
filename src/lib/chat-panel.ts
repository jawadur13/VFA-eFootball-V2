/**
 * Decisions the chat panel makes about the screen it is on, kept out of the
 * component so they can be tested without one.
 */

/** Below Tailwind's `sm` (640px): the panel is a full-width sheet and modal. */
export const CHAT_MOBILE_QUERY = "(max-width: 639.98px)";

/**
 * The visual viewport's height as a CSS length, or undefined when it is not
 * known. The visual viewport shrinks when the on-screen keyboard opens, while
 * `100dvh` does not on iOS, so the panel is sized from this instead.
 */
export function viewportHeightPx(height: number | null | undefined): string | undefined {
  if (typeof height !== "number" || !Number.isFinite(height) || height <= 0) return undefined;
  return `${Math.round(height)}px`;
}

/** Whether the panel should behave as a modal dialog. Unknown means desktop. */
export function isMobilePanel(matches: boolean | null | undefined): boolean {
  return matches === true;
}
