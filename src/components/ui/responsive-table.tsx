import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/public/empty-state";
import { cn } from "@/lib/utils";
import { ResponsiveTableFrame } from "./responsive-table-frame";
import {
  ariaSort,
  cardToggleClasses,
  cellClasses,
  lastStickyKey,
  linkCellClass,
  stickyOffsets,
  type Align,
  type CardBreakpoint,
  type Priority,
  type SortState,
} from "./responsive-table.logic";

export type Column<R> = {
  key: string;
  header: ReactNode;
  cell: (row: R) => ReactNode;
  /** 1: always · 2: from a 28rem container · 3: from a 36rem container. */
  priority: Priority;
  align?: Align;
  /** Pin to the left while the rest scrolls. Sticky columns must come first. */
  sticky?: boolean;
  /**
   * The column's width, as a CSS length. Required on every sticky column
   * except the last one — the next sticky column sits at the sum of these.
   */
  width?: string;
  /** Header text for screen readers when the visible header is an icon or empty. */
  srHeader?: string;
};

/**
 * The one data table: standings, stats, records and admin lists.
 *
 * Columns drop by **container** width, not viewport width, so the same table
 * works full-width on a desktop page and squeezed into a sidebar. With
 * `renderCard`, a narrow container shows a list of cards instead — both are
 * rendered and container-query classes display exactly one.
 *
 * A row with `rowHref` is clickable end to end through a stretched link in its
 * first cell; the table stays a real table. Do not put other links or buttons
 * in a linked row — the stretched link sits over them.
 *
 * Server-renderable: only the scroller (`ResponsiveTableFrame`) is a client
 * component, so `cell` and `renderCard` can be plain functions.
 */
export function ResponsiveTable<R>({
  columns,
  rows,
  rowKey,
  caption,
  renderCard,
  cardBreakpoint = "sm",
  rowHref,
  rowLabel,
  emptyText = "Nothing to show yet.",
  sort,
  className,
}: {
  columns: Column<R>[];
  rows: R[];
  rowKey: (row: R) => string;
  /** Read out as the table's caption, and the scroll region's label. */
  caption: string;
  renderCard?: (row: R) => ReactNode;
  cardBreakpoint?: CardBreakpoint;
  rowHref?: (row: R) => string;
  /** The row link's accessible name, when the first cell's text is not enough (a rank, say). */
  rowLabel?: (row: R) => string;
  emptyText?: ReactNode;
  sort?: SortState;
  className?: string;
}) {
  if (rows.length === 0) {
    return <EmptyState className={className}>{emptyText}</EmptyState>;
  }

  const offsets = stickyOffsets(columns);
  const lastSticky = lastStickyKey(columns);
  const toggle = renderCard ? cardToggleClasses(cardBreakpoint) : null;
  const classFor = (col: Column<R>) =>
    cellClasses(col, { isLastSticky: col.key === lastSticky });
  const styleFor = (col: Column<R>) =>
    col.sticky || col.width
      ? { left: offsets.get(col.key), width: col.width, minWidth: col.width }
      : undefined;

  return (
    // An inline-size container has no intrinsic width of its own, so in a
    // shrink-to-fit parent it would collapse to nothing: claim the full width.
    <div className={cn("@container w-full min-w-0", className)}>
      {renderCard ? (
        <ul aria-label={caption} className={cn("flex flex-col gap-2", toggle?.cards)}>
          {rows.map((row) => {
            const href = rowHref?.(row);
            return (
              <li key={rowKey(row)}>
                {href ? (
                  <Link
                    href={href}
                    aria-label={rowLabel?.(row)}
                    className="block rounded-xl"
                  >
                    {renderCard(row)}
                  </Link>
                ) : (
                  renderCard(row)
                )}
              </li>
            );
          })}
        </ul>
      ) : null}

      <div
        className={cn(
          "overflow-hidden rounded-xl bg-bg-elev shadow-e1",
          toggle?.table,
        )}
      >
        <ResponsiveTableFrame
          label={caption}
          className="group/rt overflow-x-auto data-[more=true]:[mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)]"
        >
          <table className="tnum w-full border-collapse text-body">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="h-10 border-b border-border [--rt-sticky-bg:var(--bg-elev)]">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={ariaSort(col.key, sort)}
                    style={styleFor(col)}
                    className={cn(
                      "px-2 text-small font-medium whitespace-nowrap text-fg-subtle first:pl-3 last:pr-3",
                      classFor(col),
                    )}
                  >
                    {col.srHeader ? (
                      <>
                        <span aria-hidden>{col.header}</span>
                        <span className="sr-only">{col.srHeader}</span>
                      </>
                    ) : (
                      col.header
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const href = rowHref?.(row);
                return (
                  <tr
                    key={rowKey(row)}
                    className={cn(
                      "relative h-11 border-b border-border/60 last:border-0",
                      "[--rt-sticky-bg:var(--bg-elev)]",
                      // Zebra: the sticky cells need the same colour, opaque.
                      "even:bg-bg-raised/40 even:[--rt-sticky-bg:color-mix(in_srgb,var(--bg-raised)_40%,var(--bg-elev))]",
                      // `hover:` is already gated on (hover: hover) in Tailwind v4.
                      "transition-colors duration-(--duration-state) hover:bg-bg-hover hover:[--rt-sticky-bg:var(--bg-hover)]",
                    )}
                  >
                    {columns.map((col, i) => (
                      <td
                        key={col.key}
                        style={styleFor(col)}
                        className={cn(
                          "px-2 py-1.5 whitespace-nowrap text-fg-body first:pl-3 last:pr-3",
                          classFor(col),
                          href && i === 0 && linkCellClass(Boolean(col.sticky)),
                        )}
                      >
                        {href && i === 0 ? (
                          <Link
                            href={href}
                            data-row-link=""
                            aria-label={rowLabel?.(row)}
                          >
                            {col.cell(row)}
                          </Link>
                        ) : (
                          col.cell(row)
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ResponsiveTableFrame>
      </div>
    </div>
  );
}
