"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { TeamCrest } from "@/components/public/team-crest";
import { cn } from "@/lib/utils";
import type { DrawRecord } from "../model";
import { buildTimeline } from "../timeline";
import { DrawStage } from "./DrawStage";
import type { DrawTeams } from "./types";

const formatTime = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * The replay, played like a video: play and pause, a step back or forward, a
 * timeline to drag or jump along, and 1× or 2×. It moves from frame to frame of
 * the record; it never draws anything itself.
 */
export function DrawPlayer({
  record,
  teams,
  drawnAtLabel,
  onEnd,
}: {
  record: DrawRecord;
  teams: DrawTeams;
  drawnAtLabel: string;
  /** Called when the replay reaches the end, however it got there. */
  onEnd?: () => void;
}) {
  const frames = useMemo(() => buildTimeline(record), [record]);
  const last = frames.length - 1;
  // When each frame starts, at 1×: the clock under the timeline.
  const starts = useMemo(() => {
    const out: number[] = [];
    let t = 0;
    for (const f of frames) {
      out.push(t);
      t += f.durationMs;
    }
    return out;
  }, [frames]);

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const atEnd = index === last;
  const isPlaying = playing && !atEnd;
  const frame = frames[index];

  const go = useCallback(
    (i: number) => {
      const next = Math.max(0, Math.min(last, i));
      setIndex(next);
      setStarted(true);
      if (next === last) onEnd?.();
    },
    [last, onEnd],
  );

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setTimeout(() => go(index + 1), frame.durationMs / speed);
    return () => window.clearTimeout(timer);
  }, [isPlaying, index, frame.durationMs, speed, go]);

  const play = () => {
    if (atEnd) go(0);
    setStarted(true);
    setPlaying(true);
  };
  const toggle = () => (isPlaying ? setPlaying(false) : play());
  const restart = () => {
    go(0);
    setPlaying(true);
  };
  const step = (delta: number) => {
    setPlaying(false);
    go(index + delta);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement;
    const native = target.tagName === "INPUT" || target.tagName === "BUTTON";
    if ((e.key === " " || e.key === "k") && !native) {
      e.preventDefault();
      toggle();
    } else if (e.key === "ArrowLeft" && target.tagName !== "INPUT") {
      e.preventDefault();
      step(-1);
    } else if (e.key === "ArrowRight" && target.tagName !== "INPUT") {
      e.preventDefault();
      step(1);
    }
  };

  const markers = frames.flatMap((f, i) => (f.marker ? [{ i, ...f.marker }] : []));

  return (
    <section
      aria-label="Draw replay"
      onKeyDown={onKeyDown}
      className="flex flex-col gap-3 rounded-2xl border border-border bg-bg p-2 sm:gap-4 sm:p-4"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
        <span className="rounded-full bg-comp-vcl/15 px-2.5 py-0.5 text-small font-semibold text-badge-vcl-fg">
          Record of the draw
        </span>
        <span className="text-small text-fg-muted">{drawnAtLabel}</span>
        <span className="ml-auto text-small text-fg-muted tabular-nums">
          {frame.fixtures} / {record.fixtures.length} fixtures
        </span>
      </div>

      <div className="relative">
        <DrawStage record={record} teams={teams} frame={frame} index={index} playing={isPlaying} />
        {!started ? (
          <div className="absolute inset-0 grid place-items-center rounded-2xl bg-bg/70 backdrop-blur-[2px]">
            <button
              type="button"
              onClick={play}
              className="flex min-h-14 items-center gap-3 rounded-full bg-comp-vcl px-6 py-3 font-display text-subtitle text-bg shadow-e2 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              <Play className="size-6 fill-current" aria-hidden="true" />
              Watch the draw
              <span className="text-small font-normal opacity-80">{formatTime(starts[last])}</span>
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 rounded-xl bg-bg-elev p-2 sm:flex-row sm:items-center sm:gap-3 sm:p-3">
        <div className="order-2 flex items-center justify-center gap-1 sm:order-1">
          <ControlButton label="Restart" onClick={restart}>
            <RotateCcw className="size-5" aria-hidden="true" />
          </ControlButton>
          <ControlButton label="Previous step" onClick={() => step(-1)} disabled={index === 0}>
            <SkipBack className="size-5" aria-hidden="true" />
          </ControlButton>
          <button
            type="button"
            onClick={toggle}
            aria-label={isPlaying ? "Pause" : atEnd ? "Replay" : "Play"}
            className="grid size-12 place-items-center rounded-full bg-comp-vcl text-bg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {isPlaying ? (
              <Pause className="size-6 fill-current" aria-hidden="true" />
            ) : (
              <Play className="size-6 translate-x-px fill-current" aria-hidden="true" />
            )}
          </button>
          <ControlButton label="Next step" onClick={() => step(1)} disabled={atEnd}>
            <SkipForward className="size-5" aria-hidden="true" />
          </ControlButton>
          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
            aria-label={`Speed ${speed}×, switch to ${speed === 1 ? 2 : 1}×`}
            className="grid h-11 min-w-11 place-items-center rounded-lg px-2 font-mono text-small font-bold text-fg hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-ring"
          >
            {speed}×
          </button>
        </div>

        <div className="order-1 flex min-w-0 flex-1 items-center gap-3 sm:order-2">
          <div className="relative min-w-0 flex-1 pt-5">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-5">
              {markers.map((m) => (
                <button
                  key={m.i}
                  type="button"
                  tabIndex={-1}
                  onClick={() => go(m.i)}
                  title={m.label}
                  aria-label={`Jump to ${m.label}`}
                  style={{ left: `${(m.i / last) * 100}%` }}
                  className={cn(
                    "pointer-events-auto absolute top-0 -translate-x-1/2 rounded-full",
                    index >= m.i ? "opacity-100" : "opacity-50",
                  )}
                >
                  {m.club ? (
                    <>
                      <span className="hidden sm:block">
                        <TeamCrest name={m.label} logoUrl={teams[m.club]?.logoUrl} size={16} />
                      </span>
                      <span className="block size-2 rounded-full bg-comp-vcl sm:hidden" />
                    </>
                  ) : (
                    <span className="mt-1 block size-2 rounded-full bg-fg-subtle" />
                  )}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={last}
              step={1}
              value={index}
              onChange={(e) => go(Number(e.target.value))}
              aria-label="Draw timeline"
              aria-valuetext={`${frame.caption}${frame.detail ? `, ${frame.detail}` : ""}`}
              className="h-11 w-full cursor-pointer accent-comp-vcl"
            />
          </div>
          <span className="shrink-0 font-mono text-small text-fg-muted tabular-nums">
            {formatTime(starts[index] / speed)} / {formatTime(starts[last] / speed)}
          </span>
        </div>
      </div>
    </section>
  );
}

function ControlButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid size-11 place-items-center rounded-lg text-fg hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
    >
      {children}
    </button>
  );
}
