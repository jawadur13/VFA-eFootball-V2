"use client";

import { useMemo } from "react";
import { ReplayPlayer } from "@/components/public/replay-player";
import type { PublicDraw } from "../public";
import { buildTimeline } from "../timeline";
import { DrawStage } from "./DrawStage";
import type { DrawTeams } from "./types";

/** The replay of a draw. It plays the record; it never draws anything itself. */
export function DrawPlayer({
  draw,
  teams,
  drawnAtLabel,
  onEnd,
}: {
  draw: PublicDraw;
  teams: DrawTeams;
  drawnAtLabel: string;
  /** Called when the replay reaches the end, however it got there. */
  onEnd?: () => void;
}) {
  const frames = useMemo(() => buildTimeline(draw), [draw]);
  return (
    <ReplayPlayer
      label="Draw replay"
      startLabel="Watch the draw"
      accent="var(--comp-vcl)"
      frames={frames}
      logoOf={(club) => teams[club]?.logoUrl}
      onEnd={onEnd}
      header={(frame) => (
        <>
          <span className="rounded-full bg-comp-vcl/15 px-2.5 py-0.5 text-small font-semibold text-badge-vcl-fg">
            Record of the draw
          </span>
          <span className="text-small text-fg-muted">{drawnAtLabel}</span>
          <span className="ml-auto text-small text-fg-muted tabular-nums">
            {frame.fixtures} / {draw.fixtures.length} fixtures
          </span>
        </>
      )}
    >
      {(frame, index, playing) => (
        <DrawStage draw={draw} teams={teams} frame={frame} index={index} playing={playing} />
      )}
    </ReplayPlayer>
  );
}
