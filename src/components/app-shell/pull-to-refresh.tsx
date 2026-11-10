"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { RefreshCw, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { useShell } from "@/lib/use-shell";
import { STILL_OFFLINE_MESSAGE, onlineSnapshot } from "@/lib/online-status";
import {
  PULL_MIN_SPIN_MS,
  canStartPull,
  decideAxis,
  hasPullToRefresh,
  pullDistance,
  pullProgress,
  releaseAction,
  type Axis,
} from "./pull-gesture";

/** How long "Still offline" shows after a pull while offline. */
const STILL_OFFLINE_MS = 2000;

/** Touches that start in here are never a pull. */
const EXCLUDED =
  "[data-no-ptr], [role=dialog], [data-slot=sheet-content], [data-app-tabbar], input, textarea, select, [contenteditable=true]";

/** Inside something that scrolls sideways (a chip row, a tab strip, a wide table). */
function inSidewaysScroller(el: Element | null): boolean {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth) {
      const x = getComputedStyle(n).overflowX;
      if (x === "auto" || x === "scroll") return true;
    }
  }
  return false;
}

/** A sheet, a dialog or anything else holding the page's scroll lock. */
function overlayOpen(): boolean {
  return (
    document.body.hasAttribute("data-scroll-locked") ||
    document.querySelector("[role=dialog][data-state=open]") !== null
  );
}

/**
 * The gesture itself. Document-level touch listeners, all passive: on these
 * screens <html> has `overscroll-behavior-y: none` (globals.css), so there is
 * no rubber band or browser refresh to cancel. The indicator follows the
 * finger through a CSS variable written straight to the element, so a pull
 * doesn't re-render React sixty times a second.
 */
function PullGesture() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  /*
    A refresh served from the cache can settle within a frame or two, which
    would make the spinner a flicker. It holds for PULL_MIN_SPIN_MS (set and
    cleared in the release handler and its timer, never in render or an
    effect body), and for as long as the refresh is pending after that.
  */
  const [holding, setHolding] = useState(false);
  const refreshing = isPending || holding;
  /* A pull while offline: no refresh (see releaseAction), just this, briefly. */
  const [stillOffline, setStillOffline] = useState(false);
  const indicator = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-ptr", "");

    let active = false;
    let axis: Axis = "pending";
    let startX = 0;
    let startY = 0;
    let distance = 0;
    let holdTimer: ReturnType<typeof setTimeout> | undefined;
    let offlineTimer: ReturnType<typeof setTimeout> | undefined;

    const show = (d: number) => {
      const el = indicator.current;
      if (!el) return;
      el.style.setProperty("--ptr-d", `${d}px`);
      el.style.setProperty("--ptr-p", String(pullProgress(d)));
    };
    const reset = () => {
      active = false;
      axis = "pending";
      distance = 0;
      indicator.current?.removeAttribute("data-dragging");
      show(0);
    };

    const onStart = (e: TouchEvent) => {
      reset();
      const target = e.target as Element | null;
      if (
        !canStartPull({
          scrollY: window.scrollY,
          excluded: !!target?.closest?.(EXCLUDED) || inSidewaysScroller(target),
          overlayOpen: overlayOpen(),
          multiTouch: e.touches.length > 1,
        })
      )
        return;
      active = true;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };

    const onMove = (e: TouchEvent) => {
      if (!active) return;
      if (e.touches.length > 1) return reset();
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (axis === "pending") {
        axis = decideAxis(dx, dy);
        if (axis === "ignore") return reset();
        if (axis === "pending") return;
        indicator.current?.setAttribute("data-dragging", "");
      }
      // The page may have scrolled under the finger after all.
      if (window.scrollY > 0) return reset();
      distance = pullDistance(dy);
      show(distance);
    };

    const onEnd = () => {
      if (!active) return;
      const action = axis === "pull" ? releaseAction(distance, onlineSnapshot(navigator)) : "none";
      reset();
      if (action === "none") return;
      if (action === "still-offline") {
        setStillOffline(true);
        clearTimeout(offlineTimer);
        offlineTimer = setTimeout(() => setStillOffline(false), STILL_OFFLINE_MS);
        return;
      }
      setStillOffline(false);
      setHolding(true);
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => setHolding(false), PULL_MIN_SPIN_MS);
      startTransition(() => router.refresh());
    };

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    document.addEventListener("touchcancel", reset, { passive: true });
    return () => {
      clearTimeout(holdTimer);
      clearTimeout(offlineTimer);
      document.documentElement.removeAttribute("data-ptr");
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", reset);
    };
  }, [router]);

  return (
    <>
      {/* The spinner and the offline pill are decorative; this says the same to a screen reader. */}
      <span role="status" className="sr-only">
        {refreshing ? "Refreshing" : stillOffline ? STILL_OFFLINE_MESSAGE : ""}
      </span>
      {stillOffline ? (
        // Below the offline notice's bar (about 3.5rem under the app bar), not over it.
        <div
          aria-hidden="true"
          data-ptr-offline=""
          className="pointer-events-none fixed top-[calc(env(safe-area-inset-top)_+_var(--app-bar-h,0px)_+_4.5rem)] left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-bg-elev px-3 py-2 text-small text-fg shadow-e2"
        >
          <WifiOff className="size-4 text-warning" />
          {STILL_OFFLINE_MESSAGE}
        </div>
      ) : null}
      <div
        ref={indicator}
        data-refreshing={refreshing ? "" : undefined}
        data-hidden={stillOffline ? "" : undefined}
        aria-hidden="true"
        className={cn(
          // Starts tucked under the app bar (z-40) and comes down with the finger.
          "pointer-events-none fixed top-[calc(env(safe-area-inset-top)_+_var(--app-bar-h,0px))] left-1/2 z-30 grid size-10 place-items-center rounded-full border border-border bg-bg-elev text-accent-blue shadow-e2",
          "[--ptr-d:0px] [--ptr-p:0] [translate:-50%_calc(var(--ptr-d)_-_100%)] opacity-(--ptr-p)",
          "transition-[translate,opacity] duration-200 ease-out data-dragging:transition-none",
          "data-refreshing:[translate:-50%_1rem] data-refreshing:opacity-100",
          "data-hidden:opacity-0",
        )}
      >
        <RefreshCw
          className={cn(
            "size-5 rotate-[calc(var(--ptr-p)*270deg)]",
            refreshing && "animate-spin",
          )}
        />
      </div>
    </>
  );
}

/**
 * Pull to refresh (spec §4.3): app shell only, and only on the live screens
 * (Matchday, Tables, a match, the auction). Pulling down from the top of the
 * page past the threshold calls `router.refresh()`, and the indicator spins
 * under the app bar until the refresh settles. Offline it doesn't refresh
 * (that would hard-navigate to the browser's offline page): it says "Still
 * offline", like the offline notice's Retry. Touches that start in a
 * sheet, a sideways row, the auction's bid bar or anything marked
 * `data-no-ptr` are left alone.
 */
export function PullToRefresh() {
  const pathname = usePathname();
  const shell = useShell();
  if (shell !== "app" || !hasPullToRefresh(pathname)) return null;
  return <PullGesture />;
}
