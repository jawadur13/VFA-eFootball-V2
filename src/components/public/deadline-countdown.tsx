"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deadlinePhase, priorityWindow, type DeadlinePhase } from "@/lib/priority-time";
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
 *
 * Its last minutes are priority time (`lib/priority-time`): the same countdown,
 * in amber, saying what a manager with an unplayed match has to do.
 */

type Remaining = { hours: number; minutes: number; seconds: number; phase: DeadlinePhase };

function remainingUntil(deadline: number, priorityMinutes: number, now: number): Remaining {
  const ms = Math.max(0, deadline - now);

  // Hours, not days: a deadline 40 hours away reads better as 40 than as
  // "1 day 16 hours", which is two numbers to hold in your head.
  return {
    hours: Math.floor(ms / 3_600_000),
    minutes: Math.floor((ms % 3_600_000) / 60_000),
    seconds: Math.floor((ms % 60_000) / 1000),
    phase: deadlinePhase(deadline, priorityMinutes, now),
  };
}

function Unit({ value, label, warn }: { value: string; label: string; warn: boolean }) {
  return (
    <span className="flex flex-col items-center gap-0.5">
      <span
        className={cn(
          "min-w-11 rounded-lg bg-bg-raised px-2 py-1 text-center text-stat font-display tabular-nums",
          warn ? "text-warning" : "text-fg",
        )}
      >
        {value}
      </span>
      <span className="text-small tracking-wide text-fg-subtle uppercase">{label}</span>
    </span>
  );
}

export function DeadlineCountdown({
  deadline,
  label,
  priorityMinutes = 0,
  className,
}: {
  /** ISO timestamp. */
  deadline: string;
  /** Above the numbers until priority time begins: "Deadline closes in". */
  label?: string;
  /** The season's `priority_minutes`. Only Gameweeks have priority time; a transfer window has none. */
  priorityMinutes?: number;
  /** For the column: which side it lines up on. */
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

    const tick = () => setLeft(remainingUntil(target, priorityMinutes, Date.now()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [target, priorityMinutes]);

  if (Number.isNaN(target)) return null;

  if (left?.phase === "passed") {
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
  const priority = left?.phase === "priority";
  // Under an hour is the part that actually needs attention.
  const urgent = left !== null && left.hours < 1;
  const priorityTime = priorityWindow(deadline, priorityMinutes);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {label ? (
        // A live region, so the change to priority time is announced, once.
        <span role="status" className="text-small tracking-wide text-fg-muted uppercase">
          {priority ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-warning/15 px-3 py-1 font-semibold text-warning">
              <span className="size-2 rounded-full bg-warning" aria-hidden="true" />
              Priority time
            </span>
          ) : (
            label
          )}
        </span>
      ) : null}
      <span
        role="timer"
        className="inline-flex items-end gap-3"
        // One announcement of the whole thing, rather than a screen reader
        // reciting the seconds.
        aria-label={
          left
            ? `Deadline in ${left.hours} hours ${left.minutes} minutes`
            : "Deadline countdown"
        }
      >
        <Unit value={left ? pad(left.hours) : "--"} label="hrs" warn={priority} />
        <Unit value={left ? pad(left.minutes) : "--"} label="min" warn={priority} />
        <Unit value={left ? pad(left.seconds) : "--"} label="sec" warn={urgent} />
      </span>
      {priorityTime ? (
        priority ? (
          <span className="max-w-xs text-small text-fg-body">
            Match not played yet? Mention your opponent in the official group and start it before{" "}
            {priorityTime.to}.{" "}
            <Link href="/rules" className="text-accent-blue hover:underline">
              Rules
            </Link>
          </span>
        ) : (
          <span className="text-small text-fg-muted">
            Priority time {priorityTime.day}, {priorityTime.from}–{priorityTime.to}
          </span>
        )
      ) : null}
    </div>
  );
}
