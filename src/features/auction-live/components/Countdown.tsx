"use client";
import { useEffect, useState } from "react";
import { remainingMs, type Snapshot } from "../lib/snapshot";
import { digits, L, type Lang } from "../lib/i18n";
import { shownMs, untilNextSecond } from "../lib/clock";
import { useServerClock } from "../client/server-clock";

/**
 * The lot clock. `compact` is the inline "12s" used in the phone bid bar (no progress bar).
 * `projector` scales the large clock up on 1920 px and wider screens (the public view).
 *
 * Counts from the server's clock (server-clock.ts), never the phone's. Until that clock is
 * synced it says "Syncing…" instead of a number that could be wrong. It never shows more
 * than the player's full timer, and it redraws just as the whole second changes, so every
 * screen flips to the next number together.
 */
export function Countdown({ snap, serverNow, lang, compact = false, projector = false, className = "" }: {
  snap: Snapshot; serverNow: () => number; lang: Lang; compact?: boolean; projector?: boolean; className?: string;
}) {
  const [, force] = useState(0);
  const clock = useServerClock();
  const total = (snap.lots.find((l) => l.id === snap.auction.current_lot_id)?.timer_seconds ?? snap.auction.timer_seconds ?? 20) * 1000;
  const ms = shownMs(remainingMs(snap, serverNow()), total / 1000);
  // Next redraw: when the whole second changes, and at least every 200 ms for the bar.
  useEffect(() => {
    if (ms === null) return;
    const t = setTimeout(() => force((n) => n + 1), Math.min(200, untilNextSecond(ms)) + 5);
    return () => clearTimeout(t);
  });
  if (ms === null) return null;
  if (!clock.ready) {
    return (
      <span role="timer" aria-live="off" className={`text-small text-fg-muted ${compact ? "" : "flex min-h-[4.5rem] items-center justify-center"} ${className}`}>
        {L[lang].syncing}
      </span>
    );
  }
  const secs = Math.ceil(ms / 1000);
  if (compact) {
    return (
      <span role="timer" aria-live="off" className={`font-display text-title tabular-nums ${secs <= 5 ? "text-danger" : "text-fg"} ${className}`}>
        {digits(String(secs), lang)}{L[lang].secShort}
      </span>
    );
  }
  return (
    <div className={`flex flex-col items-center gap-2 ${className}`} role="timer" aria-live="off">
      <span className={`font-display text-6xl tabular-nums ${projector ? "min-[1920px]:text-[clamp(4.5rem,5.5vw,9rem)]" : ""} ${secs <= 5 ? "text-danger" : "text-fg"}`}>{digits(String(secs), lang)}</span>
      <div className={`h-1.5 w-40 overflow-hidden rounded-full bg-bg-hover ${projector ? "min-[1920px]:h-2.5 min-[1920px]:w-[clamp(10rem,12vw,20rem)]" : ""}`}>
        <div className="h-full bg-accent-blue transition-[width] duration-200" style={{ width: `${Math.min(100, (ms / total) * 100)}%` }} />
      </div>
    </div>
  );
}
