"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { edgeState, headStuck } from "./responsive-table.logic";

const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]";

/**
 * The horizontal scroller around a `ResponsiveTable`, and its header that
 * stays in view.
 *
 * The scroller says where the scroll is: `data-scrolled` once it has left
 * the left edge (the sticky column's shadow keys off it) and `data-more` while
 * there is more to the right (the edge fade keys off that).
 *
 * **The sticky header.** A sideways scroller is a scroll container on both
 * axes, so a `position: sticky` header inside it can only stick to the
 * scroller — never to the page. Making the scroller anything else would break
 * the sideways scroll. So the header row is drawn twice: in the table, as
 * always, and in a copy just before the scroller that is `sticky` against the
 * page, at `--sticky-top` (the site header's or app bar's height, globals.css).
 * The page's own scrolling moves it, on the compositor — no script runs per
 * frame for the vertical part. The copy hangs from a zero-height box at the
 * top of the table — zero from the server render on, so nothing below it ever
 * moves when the script arrives — so it sits exactly over the real row; it is invisible
 * until the real row has scrolled under the site header, and copies the real
 * columns' widths (ResizeObserver) and the sideways scroll position (the
 * scroller's scroll event). It is `aria-hidden` and nothing in it is in the
 * tab order: the real header is the one for keyboards and screen readers. A
 * pointer can still use it (a sort header).
 *
 * The copy is a plain `overflow: hidden` box, never a scroll container a
 * finger can move, and nothing here sets `overscroll-behavior`, so a vertical
 * swipe that starts on the table still scrolls the page (0791746).
 */
export function ResponsiveTableFrame({
  label,
  className,
  tableClassName,
  head,
  columnsKey,
  fadeClassName,
  children,
}: {
  label: string;
  className?: string;
  tableClassName: string;
  /** The visible column set (keys); the copy is measured again whenever it changes. */
  columnsKey: string;
  /** The right-edge fade, shared by the scroller and the copy (it keys off `data-more`). */
  fadeClassName: string;
  /** The header `<tr>`; drawn in the table and in the sticky copy. */
  head: ReactNode;
  /** The `<tbody>`. */
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const headRef = useRef<HTMLTableSectionElement>(null);
  const holderRef = useRef<HTMLDivElement>(null);
  const copyScrollRef = useRef<HTMLDivElement>(null);
  const copyTableRef = useRef<HTMLTableElement>(null);
  const [edge, setEdge] = useState({ scrolled: false, more: false });
  const [stuck, setStuck] = useState(false);

  // Sideways: the edge state, and the copy follows the scroll.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const next = edgeState(el);
      setEdge((prev) =>
        prev.scrolled === next.scrolled && prev.more === next.more ? prev : next,
      );
      if (copyScrollRef.current) copyScrollRef.current.scrollLeft = el.scrollLeft;
    };
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);

  // The copy's column widths, from the real header.
  useEffect(() => {
    const table = tableRef.current;
    const head = headRef.current;
    const copy = copyTableRef.current;
    if (!table || !head || !copy) return;
    const measure = () => {
      const cells = copy.querySelectorAll<HTMLElement>("th");
      head.querySelectorAll("th").forEach((th, i) => {
        const cell = cells[i];
        if (!cell) return;
        const w = `${th.getBoundingClientRect().width}px`;
        cell.style.width = w;
        cell.style.minWidth = w;
        cell.style.maxWidth = w;
      });
      copy.style.width = `${table.getBoundingClientRect().width}px`;
      if (copyScrollRef.current && ref.current) copyScrollRef.current.scrollLeft = ref.current.scrollLeft;
    };
    const ro = new ResizeObserver(measure);
    ro.observe(table);
    head.querySelectorAll("th").forEach((th) => ro.observe(th));
    return () => ro.disconnect();
    // A new column set (a different leaderboard) means new <th>s to observe and measure.
  }, [columnsKey]);

  // Stuck or not: checked on scroll, and only while the table is on screen.
  useEffect(() => {
    const table = tableRef.current;
    const head = headRef.current;
    const holder = holderRef.current;
    if (!table || !head || !holder) return;
    let frame = 0;
    let listening = false;
    const check = () => {
      frame = 0;
      const h = head.getBoundingClientRect();
      const next = headStuck({
        copyTop: holder.getBoundingClientRect().top,
        headTop: h.top,
        tableBottom: table.getBoundingClientRect().bottom,
        headHeight: h.height,
      });
      setStuck(next);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      const method = on ? "addEventListener" : "removeEventListener";
      window[method]("scroll", schedule, { passive: true });
      window[method]("resize", schedule);
    };
    const io = new IntersectionObserver((entries) => {
      listen(entries.some((e) => e.isIntersecting));
      schedule();
    });
    io.observe(table);
    return () => {
      io.disconnect();
      listen(false);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // Out of the tab order, whatever the header cells hold (sort links).
  useEffect(() => {
    holderRef.current
      ?.querySelectorAll(FOCUSABLE)
      .forEach((el) => el.setAttribute("tabindex", "-1"));
  });

  const scrollable = edge.scrolled || edge.more;

  return (
    <>
      <div
        ref={holderRef}
        aria-hidden
        data-stuck={stuck}
        data-rt-sticky-head=""
        className="invisible sticky top-(--sticky-top) z-30 h-0 data-[stuck=true]:visible"
      >
        {/* Opaque behind, faded in front: the copy's right edge fades into the
            header's own colour exactly as the rows fade into the table's. */}
        <div className="bg-bg-elev shadow-e2">
          <div
            ref={copyScrollRef}
            data-scrolled={edge.scrolled}
            data-more={edge.more}
            className={`group/rt overflow-hidden ${fadeClassName}`}
          >
            <table ref={copyTableRef} className={`${tableClassName} table-fixed`}>
              <thead>{head}</thead>
            </table>
          </div>
        </div>
      </div>
      <div
        ref={ref}
        role="region"
        aria-label={label}
        // A scroller you can only move with a mouse is no scroller at all on a
        // keyboard; focusable only while there is something to scroll.
        tabIndex={scrollable ? 0 : undefined}
        data-scrolled={edge.scrolled}
        data-more={edge.more}
        className={`${className ?? ""} ${fadeClassName}`}
      >
        <table ref={tableRef} className={tableClassName}>
          <caption className="sr-only">{label}</caption>
          <thead ref={headRef}>{head}</thead>
          {children}
        </table>
      </div>
    </>
  );
}
