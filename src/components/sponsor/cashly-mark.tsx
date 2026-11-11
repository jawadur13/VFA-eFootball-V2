"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import { cn } from "@/lib/utils";

/** Cashly's mark geometry, copied from its brand file (a 64-unit tile). */
const ARC = "M42.6 21.4A15 15 0 1 0 42.6 42.6";

/**
 * Marks an element `data-in` the first time it scrolls into view, then stops
 * watching. CSS (globals.css, "The partner") plays the one-time reveal from
 * that attribute, so there is no React state, no re-render and no JS
 * animation loop. Without IntersectionObserver nothing is marked and the
 * element stays static.
 */
export function useRevealOnce<T extends Element>(ref: RefObject<T | null>, enabled = true, threshold = 0.5) {
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          el.setAttribute("data-in", "");
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, enabled, threshold]);
}

/**
 * The Cashly mark: a gold "C" with a coin in its opening, on a navy tile.
 * Inline, so it is sharp at any size; colours come from the `--cashly-*`
 * tokens. Decorative by default (the text beside it names Cashly); pass
 * `title` where the mark stands alone.
 *
 * `animate`: when it first scrolls into view the arc draws itself (about
 * 600 ms) and the coin drops into place with a small bounce (about 250 ms).
 * Static under reduced motion.
 */
export function CashlyMark({
  className,
  animate = false,
  title,
}: {
  className?: string;
  animate?: boolean;
  title?: string;
}) {
  const gradientId = useId();
  const ref = useRef<SVGSVGElement>(null);
  useRevealOnce(ref, animate, 0.6);
  return (
    <svg
      ref={ref}
      viewBox="0 0 64 64"
      className={cn("cashly-mark shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "var(--cashly-navy-from)" }} />
          <stop offset="1" style={{ stopColor: "var(--cashly-navy-to)" }} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradientId})`} />
      <path
        className="cashly-arc stroke-cashly-gold"
        d={ARC}
        pathLength={100}
        fill="none"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <circle className="cashly-coin fill-cashly-coin" cx="44.5" cy="32" r="3.6" />
    </svg>
  );
}
