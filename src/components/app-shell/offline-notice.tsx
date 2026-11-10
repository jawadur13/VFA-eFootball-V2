"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { RotateCw, WifiOff } from "lucide-react";
import {
  OFFLINE_MESSAGE,
  STILL_OFFLINE_MESSAGE,
  onlineSnapshot,
  refreshOnReconnect,
  retryAction,
  subscribeOnline,
} from "@/lib/online-status";

/**
 * "You're offline" — a slim bar under the header, in both shells.
 *
 * **A notice, not a service worker** (owner's decision; see `manifest.ts`).
 * Nothing is cached: the page already on screen stays readable, and this says
 * so, so a tap that goes nowhere is not a mystery.
 *
 * **Retry never navigates while offline.** `router.refresh()` without a
 * network makes Next fall back to a full page load, which swaps the page for
 * the browser's own offline error — the opposite of what this bar promises.
 * Offline, Retry just says "Still offline"; the page refreshes by itself, once,
 * when the connection comes back (and the bar goes away).
 *
 * Mounted once in the root layout, so it covers the website, the app, the
 * dashboard and admin alike. It floats just below the header — the public one
 * is about 4.25rem with its 44px touch targets, the dashboard and admin ones
 * 3.5rem — and under it in the stacking order so an open menu still wins. A
 * shell with a different bar height sets `--offline-top` on an ancestor.
 *
 * The live region is always in the DOM and only its contents change: a region
 * that appears already filled is not reliably announced.
 */

const subscribe = (notify: () => void) => subscribeOnline(notify);
const getSnapshot = () => onlineSnapshot(navigator);
// The server cannot know; assume online so nothing flashes on hydration.
const getServerSnapshot = () => true;

/** How long "Still offline" stays beside the button after a Retry. */
const FEEDBACK_MS = 2500;

export function OfflineNotice() {
  const online = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const router = useRouter();
  const [stillOffline, setStillOffline] = useState(false);
  const wasOffline = useRef(false);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Refresh once on reconnect. Event callbacks only — nothing set in the body.
  useEffect(() => {
    wasOffline.current = !onlineSnapshot(navigator);
    const onChange = () => {
      const now = onlineSnapshot(navigator);
      if (refreshOnReconnect(wasOffline.current, now)) {
        clearTimeout(feedbackTimer.current);
        setStillOffline(false);
        router.refresh();
      }
      wasOffline.current = !now;
    };
    const off = subscribeOnline(onChange);
    return () => {
      off();
      clearTimeout(feedbackTimer.current);
    };
  }, [router]);

  const retry = () => {
    if (retryAction(onlineSnapshot(navigator)) === "refresh") {
      router.refresh();
      return;
    }
    setStillOffline(true);
    clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setStillOffline(false), FEEDBACK_MS);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-3"
      style={{ top: "calc(var(--offline-top, 4.5rem) + env(safe-area-inset-top))" }}
    >
      {online ? null : (
        <div className="pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-xl border border-border bg-bg-elev/95 py-1 pr-1 pl-3 text-small text-fg shadow-e3 backdrop-blur">
          <WifiOff className="size-4 shrink-0 text-warning" aria-hidden />
          <p className="min-w-0 flex-1">
            {OFFLINE_MESSAGE}
            {stillOffline ? (
              <span className="ml-1.5 font-medium text-warning">{STILL_OFFLINE_MESSAGE}</span>
            ) : null}
          </p>
          <button
            type="button"
            onClick={retry}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 font-medium text-accent-blue hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:h-11"
          >
            <RotateCw className="size-4" aria-hidden />
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
