/** How far down, in viewport heights, before "Back to top" is offered. */
export const BACK_TO_TOP_AFTER = 1.5;

/** Shown once the visitor has scrolled past 1.5 screens. */
export function backToTopShown(scrollY: number, viewportHeight: number): boolean {
  return viewportHeight > 0 && scrollY > viewportHeight * BACK_TO_TOP_AFTER;
}
