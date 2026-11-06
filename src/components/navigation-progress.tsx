"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  beginLink,
  endLink,
  getServerSnapshot,
  getSnapshot,
  isBusy,
  resetNavigation,
  subscribe,
} from "@/lib/navigation-store";
import { startsNavigation } from "@/lib/link-click";
import {
  IDLE,
  complete,
  reset,
  start,
  trickle,
  type ProgressState,
} from "@/lib/progress-machine";

/** No navigation is allowed to leave the bar up longer than this. */
const MAX_MS = 8_000;
/** How long a navigation runs before a screen reader is told about it. */
const ANNOUNCE_AFTER_MS = 1_000;

type Action = "start" | "trickle" | "complete" | "reset";

function reduce(state: ProgressState, action: Action): ProgressState {
  switch (action) {
    case "start":
      return start(state);
    case "trickle":
      return trickle(state);
    case "complete":
      return complete(state);
    case "reset":
      return reset();
  }
}

/**
 * The thin bar at the very top of the window that says "something is
 * happening" between a click and the new page.
 *
 * Links: a bubble-phase click listener (after Link has handled it) on the document sees every same-origin
 * `<a>` (Next's `<Link>` renders one), which is more reliable than wrapping
 * `Link`, and covers markdown content and plain anchors too. It ends when the
 * pathname or search params change.
 *
 * Programmatic navigation: controls call `useNavigate()`, which runs the router
 * inside a transition and registers it in the same store, so the bar follows
 * it until React finishes the transition.
 *
 * It reads `useSearchParams`, so it must be mounted under a Suspense boundary.
 */
export function NavigationProgress() {
  const nav = React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const busy = isBusy(nav);
  const pending = nav.transitions > 0;

  const pathname = usePathname();
  const search = useSearchParams().toString();

  const [progress, dispatch] = React.useReducer(reduce, IDLE);
  const [slow, setSlow] = React.useState(false);

  // Links: start on click, end when the URL has changed.
  React.useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target instanceof Element ? event.target : null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      const go = startsNavigation({
        defaultPrevented: event.defaultPrevented,
        rel: anchor.getAttribute("rel"),
        button: event.button,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        href: anchor.href || null,
        target: anchor.getAttribute("target"),
        download: anchor.hasAttribute("download"),
        current: window.location.href,
      });
      if (go) beginLink();
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  React.useEffect(() => {
    endLink();
  }, [pathname, search]);

  // The bar itself.
  React.useEffect(() => {
    if (busy) {
      dispatch("start");
      const tick = setInterval(() => dispatch("trickle"), 250);
      const max = setTimeout(resetNavigation, MAX_MS);
      return () => {
        clearInterval(tick);
        clearTimeout(max);
      };
    }
    dispatch("complete");
    const fade = setTimeout(() => dispatch("reset"), 350);
    return () => clearTimeout(fade);
  }, [busy]);

  // Only a long wait is worth a screen-reader announcement.
  React.useEffect(() => {
    if (!busy) return;
    const id = setTimeout(() => setSlow(true), ANNOUNCE_AFTER_MS);
    return () => {
      clearTimeout(id);
      setSlow(false);
    };
  }, [busy]);

  // In-page changes (filters, tabs, season): flag the document so the results
  // dim without every page being rewritten. See `[data-nav-pending]` in globals.css.
  React.useEffect(() => {
    if (!pending) return;
    const root = document.documentElement;
    const main = document.getElementById("main");
    root.dataset.navPending = "true";
    main?.setAttribute("aria-busy", "true");
    return () => {
      delete root.dataset.navPending;
      main?.removeAttribute("aria-busy");
    };
  }, [pending]);

  const idle = progress.status === "idle";
  const finishing = progress.status === "finishing";

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 z-[100] h-[3px]"
        style={{ top: "env(safe-area-inset-top, 0px)" }}
      >
        <div
          className="h-full origin-left bg-accent-blue shadow-[0_0_8px_var(--brand-accent-blue)]"
          style={{
            transform: `scaleX(${progress.value})`,
            opacity: idle || finishing ? 0 : 1,
            transition: idle
              ? "none"
              : finishing
                ? "transform 200ms ease-out, opacity 250ms ease-out 120ms"
                : "transform 250ms ease-out",
          }}
        />
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {slow ? "Loading" : ""}
      </span>
    </>
  );
}
