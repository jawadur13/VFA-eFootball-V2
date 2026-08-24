"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Time left until the Gameweek deadline, counting down.
 *
 * Hours, minutes and seconds rather than "in 2 days" — a manager submitting a
 * squad wants to know how long they actually have, and a number that moves is
 * the difference between a date on a page and a deadline you can feel.
 *
 * The server renders the static parts and this fills in the numbers, so there
 * is no layout shift when it starts: the boxes are the same size whether they
 * hold `--` or `07`.
 */

type Remaining = { hours: number; minutes: number; seconds: number; passed: boolean };

function remainingUntil(deadline: number, now: number): Remaining {
  const ms = deadline - now;
  if (ms <= 0) return { hours: 0, minutes: 0, seconds: 0, passed: true };

  // Hours, not days: a deadline 40 hours away reads better as 40 than as
  // "1 day 16 hours", which is two numbers to hold in your head.
  return {
    hours: Math.floor(ms / 3_600_000),
    minutes: Math.floor((ms % 3_600_000) / 60_000),
    seconds: Math.floor((ms % 60_000) / 1000),
    passed: false,
  };
}

function Unit({ value, label }: { value: string; label: string }) {
  return (
    <span className="flex flex-col items-center gap-0.5">
      <span className="min-w-11 rounded-lg bg-bg-raised px-2 py-1 text-center text-stat font-display tabular-nums text-fg">
        {value}
      </span>
      <span className="text-small tracking-wide text-fg-subtle uppercase">{label}</span>
    </span>
  );
}

export function DeadlineCountdown({
  deadline,
  className,
}: {
  /** ISO timestamp. */
  deadline: string;
  className?: string;
}) {
  const target = new Date(deadline).getTime();

  /*
    Null until the browser has run, and rendered as `--`.

    Reading the clock while rendering would make the server's output and the
    first client render disagree — the server's "now" is always older — and
    React would report a hydration mismatch on a page that is otherwise
    static.
  */
  const [left, setLeft] = useState<Remaining | null>(null);

  useEffect(() => {
    if (Number.isNaN(target)) return;

    const tick = () => setLeft(remainingUntil(target, Date.now()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [target]);

  if (Number.isNaN(target)) return null;

  if (left?.passed) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-2 rounded-lg bg-bg-raised px-3 py-1.5 text-body text-fg-muted",
          className,
        )}
      >
        <span className="size-2 rounded-full bg-fg-subtle" aria-hidden="true" />
        Deadline passed
      </span>
    );
  }

  const pad = (value: number) => String(value).padStart(2, "0");
  // Under an hour is the part that actually needs attention.
  const urgent = left !== null && left.hours < 1;

  return (
    <span
      className={cn("inline-flex items-end gap-3", className)}
      // One announcement of the whole thing, rather than a screen reader
      // reciting the seconds.
      aria-label={
        left
          ? `Deadline in ${left.hours} hours ${left.minutes} minutes`
          : "Deadline countdown"
      }
    >
      <Unit value={left ? String(left.hours).padStart(2, "0") : "--"} label="hrs" />
      <Unit value={left ? pad(left.minutes) : "--"} label="min" />
      <span className={cn(urgent && "text-warning")}>
        <Unit value={left ? pad(left.seconds) : "--"} label="sec" />
      </span>
    </span>
  );
}
