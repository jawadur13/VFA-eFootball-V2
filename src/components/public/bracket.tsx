"use client";

import { useState } from "react";
import Link from "next/link";
import { TeamCrest } from "./team-crest";
import { PendingCrest, PendingName } from "./pending-club";
import { EmptyState } from "./empty-state";
import { cn } from "@/lib/utils";
import { Surface } from "@/components/ui/surface";
import type { SlotSource } from "@/lib/slot-source";
import { defaultRoundIndex, shortRoundLabel } from "@/lib/bracket-rounds";

export type BracketMatch = {
  id: string;
  bracketSlot: string | null;
  homeName: string | null;
  awayName: string | null;
  homeLogo: string | null;
  awayLogo: string | null;
  homeFrom: SlotSource | null;
  awayFrom: SlotSource | null;
  homeScore: number | null;
  awayScore: number | null;
  winnerTeamId: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  status: string;
};

function Side({
  name,
  from,
  logo,
  score,
  isWinner,
  played,
}: {
  name: string | null;
  from: SlotSource | null;
  logo: string | null;
  score: number | null;
  isWinner: boolean;
  played: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 px-2 py-1.5",
        isWinner ? "text-fg" : "text-fg-muted",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        {name ? <TeamCrest name={name} logoUrl={logo} size={18} /> : <PendingCrest size={18} />}
        <span
          className={cn(
            "min-w-0 text-body",
            name ? "truncate" : "line-clamp-2",
            isWinner && "font-semibold",
          )}
        >
          {name ?? <PendingName source={from} />}
        </span>
      </span>
      <span className="tnum text-body">{played ? score : "–"}</span>
    </div>
  );
}

/**
 * Knockout bracket rendered as columns of ties, one per round (`bracketColumns`).
 *
 * From `sm` up every round is a column in a scroll region that can be focused
 * and scrolled with the arrow keys, with a fade on its right edge while there
 * is more to see. Below `sm` one round shows at a time, picked from a row of
 * buttons, because a 224px column per round never fits a phone. Every tie is a
 * link to its page. Winner side is highlighted.
 */
export function Bracket({
  stages,
}: {
  stages: { name: string; matches: BracketMatch[] }[];
}) {
  const [picked, setPicked] = useState<number | null>(null);

  if (stages.every((s) => s.matches.length === 0)) {
    return (
      <EmptyState className="p-6">
        The bracket will appear once knockout ties are created.
      </EmptyState>
    );
  }

  const current = picked ?? defaultRoundIndex(stages);

  return (
    <div className="flex flex-col gap-4">
      <div
        role="group"
        aria-label="Round"
        className="flex flex-wrap gap-2 sm:hidden"
      >
        {stages.map((stage, index) => (
          <button
            key={index}
            type="button"
            aria-pressed={index === current}
            aria-label={stage.name}
            onClick={() => setPicked(index)}
            className={cn(
              "min-h-11 min-w-11 rounded-full px-4 text-body font-medium transition-colors",
              index === current
                ? "bg-primary text-primary-foreground"
                : "bg-bg-raised text-fg-body hover:bg-bg-hover",
            )}
          >
            {shortRoundLabel(stage.name)}
          </button>
        ))}
      </div>

      <div className="relative sm:after:pointer-events-none sm:after:absolute sm:after:inset-y-0 sm:after:right-0 sm:after:w-10 sm:after:bg-gradient-to-l sm:after:from-bg sm:after:to-transparent">
        <div
          tabIndex={0}
          role="region"
          aria-label="Knockout bracket"
          className="flex gap-6 overflow-x-auto pb-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {stages.map((stage, index) => (
            <div
              key={index}
              className={cn(
                "min-w-0 flex-col gap-3 sm:flex sm:min-w-56 sm:max-w-64",
                index === current ? "flex w-full sm:w-auto" : "hidden",
              )}
            >
              <h3 className="font-display text-body font-bold text-fg-body">
                {stage.name}
              </h3>
              <div className="flex flex-1 flex-col justify-around gap-4">
                {stage.matches.map((m) => {
                  const played = m.status === "played";
                  return (
                    <Link
                      key={m.id}
                      href={`/matches/${m.id}`}
                      className="block rounded-xl transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <Surface pad="none" className="divide-y divide-border">
                        {m.bracketSlot ? (
                          <p className="px-2 py-1 text-small uppercase tracking-wide text-fg-subtle">
                            {m.bracketSlot}
                          </p>
                        ) : null}
                        <Side
                          name={m.homeName}
                          from={m.homeFrom}
                          logo={m.homeLogo}
                          score={m.homeScore}
                          played={played}
                          isWinner={
                            m.winnerTeamId !== null &&
                            m.winnerTeamId === m.homeTeamId
                          }
                        />
                        <Side
                          name={m.awayName}
                          from={m.awayFrom}
                          logo={m.awayLogo}
                          score={m.awayScore}
                          played={played}
                          isWinner={
                            m.winnerTeamId !== null &&
                            m.winnerTeamId === m.awayTeamId
                          }
                        />
                      </Surface>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
