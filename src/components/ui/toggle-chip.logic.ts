/** Scroll geometry of a chip row, as read from the element. */
export type RowGeometry = { scrollLeft: number; clientWidth: number; scrollWidth: number };

/**
 * The right-edge fade says "there is more this way", so it is only drawn while
 * that is true: the row overflows and is not already scrolled to its end.
 * One pixel of slack absorbs the fractional widths browsers report.
 */
export function needsFade({ scrollLeft, clientWidth, scrollWidth }: RowGeometry): boolean {
  if (scrollWidth - clientWidth <= 1) return false;
  return scrollLeft + clientWidth < scrollWidth - 1;
}

/**
 * The scrollLeft that brings a chip fully into view, with `margin` px of room
 * beyond it so the fade does not sit on it. Unchanged when it is already visible.
 */
export function revealScrollLeft(
  chip: { left: number; width: number },
  view: { scrollLeft: number; clientWidth: number },
  margin = 0,
): number {
  const right = chip.left + chip.width;
  if (chip.left < view.scrollLeft) return Math.max(0, chip.left - margin);
  if (right > view.scrollLeft + view.clientWidth) return Math.max(0, right - view.clientWidth + margin);
  return view.scrollLeft;
}
