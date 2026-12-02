"use client";

import { useMemo } from "react";
import { ReplayPlayer } from "@/components/public/replay-player";
import { TIES, type BracketRecord } from "../structure";
import { buildTimeline } from "../timeline";
import { BracketStage } from "./BracketStage";
import type { ClubView } from "./types";

/** The bracket put together step by step: the seeding, the byes, then each round. */
export function BracketPlayer({ record, clubs }: { record: BracketRecord; clubs: ClubView[] }) {
  const frames = useMemo(() => buildTimeline(record), [record]);
  return (
    <ReplayPlayer
      label="Bracket walk-through"
      startLabel="See how it was made"
      accent="var(--comp-vcc)"
      frames={frames}
      header={(frame) => (
        <>
          <span className="rounded-full bg-comp-vcc/15 px-2.5 py-0.5 text-small font-semibold text-badge-vcc-fg">
            How the bracket was made
          </span>
          <span className="ml-auto text-small text-fg-muted tabular-nums">
            {frame.placed.length} / {TIES.length} ties
          </span>
        </>
      )}
    >
      {(frame, index) => (
        <BracketStage seededBy={record.seededBy.season} clubs={clubs} frame={frame} index={index} />
      )}
    </ReplayPlayer>
  );
}
