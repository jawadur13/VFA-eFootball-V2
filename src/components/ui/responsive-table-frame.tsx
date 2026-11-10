"use client";

import { useEffect, useRef, useState } from "react";
import { edgeState } from "./responsive-table.logic";

/**
 * The horizontal scroller around a `ResponsiveTable`.
 *
 * Its only job is to say where the scroll is: `data-scrolled` once it has left
 * the left edge (the sticky column's shadow keys off it) and `data-more` while
 * there is more to the right (the edge fade keys off that). Everything else
 * about the table renders on the server.
 *
 * State is only ever set from the scroll and resize callbacks — a
 * ResizeObserver fires once on `observe`, which gives the first measurement.
 */
export function ResponsiveTableFrame({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ scrolled: false, more: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const next = edgeState(el);
      setEdge((prev) =>
        prev.scrolled === next.scrolled && prev.more === next.more ? prev : next,
      );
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

  const scrollable = edge.scrolled || edge.more;

  return (
    <div
      ref={ref}
      role="region"
      aria-label={label}
      // A scroller you can only move with a mouse is no scroller at all on a
      // keyboard; focusable only while there is something to scroll.
      tabIndex={scrollable ? 0 : undefined}
      data-scrolled={edge.scrolled}
      data-more={edge.more}
      className={className}
    >
      {children}
    </div>
  );
}
