"use client";
import { useEffect, useState } from "react";
import { remainingMs, type Snapshot } from "../lib/snapshot";
import { digits, L, type Lang } from "../lib/i18n";

/** The lot clock. `compact` is the inline "12s" used in the phone bid bar (no progress bar). */
export function Countdown({ snap, serverNow, lang, compact = false }: {
  snap: Snapshot; serverNow: () => number; lang: Lang; compact?: boolean;
}) {
  const [, force] = useState(0);
  useEffect(() => { const t = setInterval(() => force((n) => n + 1), 200); return () => clearInterval(t); }, []);
  const ms = remainingMs(snap, serverNow());
  if (ms === null) return null;
  const secs = Math.ceil(ms / 1000);
  if (compact) {
    return (
      <span role="timer" aria-live="off" className={`font-display text-title tabular-nums ${secs <= 5 ? "text-danger" : "text-fg"}`}>
        {digits(String(secs), lang)}{L[lang].secShort}
      </span>
    );
  }
  const total = (snap.lots.find((l) => l.id === snap.auction.current_lot_id)?.timer_seconds ?? snap.auction.timer_seconds ?? 20) * 1000;
  return (
    <div className="flex flex-col items-center gap-2" role="timer" aria-live="off">
      <span className={`font-display text-6xl tabular-nums ${secs <= 5 ? "text-danger" : "text-fg"}`}>{digits(String(secs), lang)}</span>
      <div className="h-1.5 w-40 overflow-hidden rounded-full bg-bg-hover">
        <div className="h-full bg-accent-blue transition-[width] duration-200" style={{ width: `${Math.min(100, (ms / total) * 100)}%` }} />
      </div>
    </div>
  );
}
