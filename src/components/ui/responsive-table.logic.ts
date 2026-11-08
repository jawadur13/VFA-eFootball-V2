/**
 * Pure helpers behind `ResponsiveTable` — the class names it puts on cells,
 * the offsets of sticky columns, and the scroll-edge state.
 *
 * Every class here is a literal string so Tailwind's scanner sees it; do not
 * build them by concatenating fragments.
 */

export type Priority = 1 | 2 | 3;
export type Align = "left" | "right" | "center";
export type SortState = { key: string; dir: "asc" | "desc" };
export type CardBreakpoint = "sm" | "md";

/** The parts of a column the class helpers need. */
export type ColumnShape = {
  key: string;
  priority?: Priority;
  align?: Align;
  sticky?: boolean;
  /** CSS length. Needed on every sticky column but the last, so the next one knows where to sit. */
  width?: string;
};

/**
 * Which container width a column appears from. The header and its body cells
 * take the same class, so a column is never half there.
 *
 * - 1: always
 * - 2: from `@md` (28rem container)
 * - 3: from `@xl` (36rem container)
 */
export function priorityClass(priority: Priority): string {
  switch (priority) {
    case 1:
      return "";
    case 2:
      return "hidden @md:table-cell";
    case 3:
      return "hidden @xl:table-cell";
  }
}

export function alignClass(align: Align | undefined): string {
  switch (align) {
    case "right":
      return "text-right";
    case "center":
      return "text-center";
    default:
      return "text-left";
  }
}

/**
 * `left` for each sticky column: the sum of the widths of the sticky columns
 * before it. Non-sticky columns are absent from the map.
 */
export function stickyOffsets(columns: readonly ColumnShape[]): Map<string, string> {
  const out = new Map<string, string>();
  const before: string[] = [];
  for (const col of columns) {
    if (!col.sticky) continue;
    out.set(col.key, before.length === 0 ? "0px" : `calc(0px + ${before.join(" + ")})`);
    before.push(col.width ?? "0px");
  }
  return out;
}

/** The right-most sticky column — the one that casts the shadow when scrolled. */
export function lastStickyKey(columns: readonly ColumnShape[]): string | null {
  let last: string | null = null;
  for (const col of columns) if (col.sticky) last = col.key;
  return last;
}

/**
 * Classes shared by a column's `<th>` and `<td>`s.
 *
 * A sticky cell is opaque — its background comes from `--rt-sticky-bg`, which
 * the row sets to the same colour the row itself shows (plain, zebra or
 * hovered) — so the columns scrolling under it do not show through.
 */
export function cellClasses(col: ColumnShape, opts: { isLastSticky: boolean }): string {
  const parts = [priorityClass(col.priority ?? 1), alignClass(col.align)];
  if (col.sticky) {
    parts.push("sticky z-10 bg-(--rt-sticky-bg)");
    if (opts.isLastSticky) {
      // A strip of shadow just past the cell's right edge. A pseudo-element,
      // not `box-shadow`: Chrome does not paint a cell's box-shadow in a
      // border-collapse table.
      parts.push(
        "before:pointer-events-none before:absolute before:inset-y-0 before:left-full before:w-2 before:bg-linear-to-r before:from-black/45 before:to-transparent before:opacity-0 before:transition-opacity before:duration-(--duration-state) before:content-[''] group-data-[scrolled=true]/rt:before:opacity-100",
      );
    }
  }
  return parts.filter(Boolean).join(" ");
}

/**
 * The cell that holds the row's link, and the link's stretched hit area.
 *
 * A sticky cell is positioned, so it — not the row — is the containing block
 * of the link's `::after`; `inset-0` would cover that one cell only. A sticky
 * first cell is also always flush with the scroller's left edge, so the hit
 * area is sized to the container's width (`100cqw`) instead, and the cell is
 * lifted above the other sticky cells so they do not swallow the click.
 */
export function linkCellClass(sticky: boolean): string {
  return sticky
    ? "z-20 [&_[data-row-link]]:after:absolute [&_[data-row-link]]:after:inset-y-0 [&_[data-row-link]]:after:left-0 [&_[data-row-link]]:after:w-[100cqw] [&_[data-row-link]]:after:content-['']"
    : "[&_[data-row-link]]:after:absolute [&_[data-row-link]]:after:inset-0 [&_[data-row-link]]:after:z-20 [&_[data-row-link]]:after:content-['']";
}

export function ariaSort(
  key: string,
  sort: SortState | undefined,
): "ascending" | "descending" | undefined {
  if (!sort || sort.key !== key) return undefined;
  return sort.dir === "asc" ? "ascending" : "descending";
}

/** Cards below the breakpoint, the table from it — both rendered, one displayed. */
export function cardToggleClasses(bp: CardBreakpoint): { cards: string; table: string } {
  return bp === "md"
    ? { cards: "@md:hidden", table: "hidden @md:block" }
    : { cards: "@sm:hidden", table: "hidden @sm:block" };
}

/** Whether the scroller has moved off its left edge, and whether there is more to its right. */
export function edgeState(el: {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
}): { scrolled: boolean; more: boolean } {
  return {
    scrolled: el.scrollLeft > 0,
    more: el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
  };
}
