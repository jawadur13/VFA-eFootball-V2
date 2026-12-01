"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import type { DrawRecord } from "../model";
import { DrawClubs } from "./DrawClubs";
import { DrawPlayer } from "./DrawPlayer";
import type { DrawTeams } from "./types";

/**
 * The replay, then the result club by club. The result stays folded until the
 * replay reaches its end (or the visitor asks for it), so watching is not
 * spoiled by the page below.
 */
export function DrawShow({
  record,
  teams,
  drawnAtLabel,
}: {
  record: DrawRecord;
  teams: DrawTeams;
  drawnAtLabel: string;
}) {
  const [revealed, setRevealed] = useState(false);
  const reveal = useCallback(() => setRevealed(true), []);

  return (
    <div className="flex flex-col gap-10">
      <DrawPlayer record={record} teams={teams} drawnAtLabel={drawnAtLabel} onEnd={reveal} />

      <section aria-labelledby="draw-clubs" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="draw-clubs" className="font-display text-title text-fg">
              Club by club
            </h2>
            <p className="text-small text-fg-muted">
              Every club&apos;s ticket and six opponents. Match dates follow in the fixtures.
            </p>
          </div>
          {!revealed ? (
            <Button variant="outline" className="min-h-11" onClick={reveal}>
              Show the results
            </Button>
          ) : null}
        </div>
        {revealed ? (
          <DrawClubs record={record} teams={teams} />
        ) : (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-small text-fg-muted">
            Hidden so the replay keeps its surprises. It opens when the draw ends.
          </p>
        )}
      </section>
    </div>
  );
}
