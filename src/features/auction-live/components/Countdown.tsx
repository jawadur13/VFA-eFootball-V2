"use client";
import { useEffect, useState } from "react";
import { remainingMs, type Snapshot } from "../lib/snapshot";
import { digits, type Lang } from "../lib/i18n";

export function Countdown({ snap, serverNow, lang }: { snap: Snapshot; serverNow: () => number; lang: Lang }) {
  const [, force] = useState(0);
  useEffect(() => { const t = setInterval(() => force((n) => n + 1), 200); return () => clearInterval(t); }, []);
  const ms = remainingMs(snap, serverNow());
  if (ms === null) return null;
  const secs = Math.ceil(ms / 1000);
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
