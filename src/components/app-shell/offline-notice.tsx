"use client";

import { useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCw, WifiOff } from "lucide-react";
import { OFFLINE_MESSAGE, onlineSnapshot, subscribeOnline } from "@/lib/online-status";

/**
 * "You're offline" — a slim bar under the header, in both shells.
 *
 * **A notice, not a service worker** (owner's decision; see `manifest.ts`).
 * Nothing is cached: the page already on screen stays readable, and this says
 * so, so a tap that goes nowhere is not a mystery.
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

export function OfflineNotice() {
  const online = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const router = useRouter();
  const [pending, startTransition] = useTransition();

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
          <p className="min-w-0 flex-1">{OFFLINE_MESSAGE}</p>
          <button
            type="button"
            onClick={() => startTransition(() => router.refresh())}
            disabled={pending}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 font-medium text-accent-blue hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60 pointer-coarse:h-11"
          >
            <RotateCw className={pending ? "size-4 animate-spin" : "size-4"} aria-hidden />
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
