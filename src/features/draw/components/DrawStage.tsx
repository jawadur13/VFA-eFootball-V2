"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { TeamCrest } from "@/components/public/team-crest";
import { cn } from "@/lib/utils";
import { clubGames, type PublicDraw, type Venue } from "../public";
import { chipState, GAMES_PER_CLUB, type ChipState, type Frame } from "../timeline";
import type { DrawTeams } from "./types";

/**
 * Everything the replay shows for one frame: the clubs in the draw and the card
 * for the club being drawn (or the finished draw). It holds no state of the
 * draw; the frame says it all.
 */
export function DrawStage({
  draw,
  teams,
  frame,
  index,
  playing,
}: {
  draw: PublicDraw;
  teams: DrawTeams;
  frame: Frame;
  /** The frame's position, so a step's animation replays when it is landed on again. */
  index: number;
  playing: boolean;
}) {
  return (
    <div className="grid gap-3 sm:gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <ClubList draw={draw} teams={teams} frame={frame} index={index} />
      <CenterCard draw={draw} teams={teams} frame={frame} index={index} playing={playing} />
    </div>
  );
}

/** The club's code on a phone, where the list is three across; its name from `sm` up. */
function ClubName({ name, short }: { name: string; short: string | undefined }) {
  return (
    <>
      <span className="sm:hidden">{short ?? name}</span>
      <span className="hidden sm:inline">{name}</span>
    </>
  );
}

function ClubList({
  draw,
  teams,
  frame,
  index,
}: {
  draw: PublicDraw;
  teams: DrawTeams;
  frame: Frame;
  index: number;
}) {
  return (
    <section aria-label="Clubs in the draw" className="flex min-w-0 flex-col gap-2 rounded-xl bg-bg-elev p-2 shadow-e1 sm:p-3">
      <h3 className="px-1 text-small font-semibold tracking-wide text-fg-subtle uppercase">
        Clubs · {draw.clubs.length}
      </h3>
      <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
        {draw.clubs.map((c) => {
          const state = chipState(frame, c.id);
          return (
            <li key={c.id}>
              <ClubChip
                // A new key on the step that changes this chip, so its animation runs again.
                key={state === "picked" || state === "current" ? `${c.id}-${index}` : c.id}
                name={c.name}
                team={teams[c.id]}
                state={state}
                scanIndex={Math.max(0, frame.pool.indexOf(c.id))}
                known={frame.known[c.id].length}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const CHIP: Record<ChipState, string> = {
  idle: "bg-bg-raised",
  full: "bg-bg-raised opacity-60",
  current: "bg-comp-vcl/20 ring-2 ring-comp-vcl draw-pop",
  pool: "bg-comp-vcl/10 ring-1 ring-comp-vcl/50 draw-scan",
  picked: "bg-comp-vcl/30 ring-2 ring-comp-vcl draw-pop",
  dim: "bg-bg-raised opacity-35",
};

function ClubChip({
  name,
  team,
  state,
  scanIndex,
  known,
}: {
  name: string;
  team: DrawTeams[string] | undefined;
  state: ChipState;
  scanIndex: number;
  known: number;
}) {
  return (
    <div
      style={{ ["--i" as string]: scanIndex }}
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-lg px-1.5 py-1.5 transition-opacity duration-300 sm:flex-row sm:items-center sm:gap-2 sm:px-2",
        CHIP[state],
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
        <TeamCrest name={name} logoUrl={team?.logoUrl} size={24} className="shrink-0" />
        <span className="min-w-0 truncate text-small font-medium text-fg" title={name}>
          <ClubName name={name} short={team?.shortName} />
        </span>
      </div>
      <span className="flex shrink-0 items-center gap-0.5" aria-label={`${known} of ${GAMES_PER_CLUB} opponents drawn`}>
        {Array.from({ length: GAMES_PER_CLUB }, (_, k) => (
          <span key={k} className={cn("size-1.5 rounded-full", k < known ? "bg-comp-vcl" : "bg-fg-subtle/30")} />
        ))}
        {known === GAMES_PER_CLUB ? (
          <Check className="ml-0.5 hidden size-3.5 text-success sm:block" aria-hidden="true" />
        ) : null}
      </span>
    </div>
  );
}

function CenterCard({
  draw,
  teams,
  frame,
  index,
  playing,
}: {
  draw: PublicDraw;
  teams: DrawTeams;
  frame: Frame;
  index: number;
  playing: boolean;
}) {
  return (
    <div
      style={{ ["--comp" as string]: "var(--comp-vcl)" }}
      className="comp-wash flex min-h-[22rem] min-w-0 flex-col gap-4 rounded-2xl bg-bg-elev p-4 shadow-e2 sm:p-6"
    >
      <div aria-live="polite" aria-atomic="true" className="flex flex-col gap-1">
        <p key={`c-${index}`} className="draw-card-in font-display text-title text-fg">
          {frame.caption}
        </p>
        {frame.detail ? <p className="text-small text-fg-muted">{frame.detail}</p> : null}
      </div>
      {frame.kind === "intro" ? <Intro draw={draw} teams={teams} /> : null}
      {frame.current ? (
        <ClubCard draw={draw} teams={teams} frame={frame} index={index} playing={playing} />
      ) : null}
      {frame.kind === "complete" ? <Summary draw={draw} teams={teams} /> : null}
    </div>
  );
}

function Intro({ draw, teams }: { draw: PublicDraw; teams: DrawTeams }) {
  return (
    <ul className="flex flex-wrap justify-center gap-3 py-4" aria-hidden="true">
      {draw.clubs.map((c, k) => (
        <li key={c.id} className="draw-card-in" style={{ animationDelay: `${k * 60}ms` }}>
          <TeamCrest name={c.name} logoUrl={teams[c.id]?.logoUrl} size={40} />
        </li>
      ))}
    </ul>
  );
}

function ClubCard({
  draw,
  teams,
  frame,
  index,
  playing,
}: {
  draw: PublicDraw;
  teams: DrawTeams;
  frame: Frame;
  index: number;
  playing: boolean;
}) {
  const id = frame.current as string;
  const club = draw.clubs.find((c) => c.id === id);
  const known = frame.known[id];
  const nameOf = (x: string) => draw.clubs.find((c) => c.id === x)?.name ?? x;
  // Each ball replays its entrance; draws within the same ball do not.
  const ballIndex = frame.balls.length;
  return (
    <div key={`ball-${ballIndex}`} className="draw-card-in flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <TeamCrest name={club?.name ?? id} logoUrl={teams[id]?.logoUrl} size={64} className="shrink-0" />
        <span className="min-w-0 truncate font-display text-subtitle text-fg">{club?.name}</span>
      </div>

      {frame.kind === "drawing" || frame.kind === "pick" ? (
        <div className="flex min-h-16 items-center justify-center rounded-xl border border-dashed border-comp-vcl/60 bg-bg-raised px-3 py-2">
          {frame.kind === "pick" && frame.picked ? (
            <span key={`pick-${index}`} className="draw-pop flex min-w-0 items-center gap-3">
              <TeamCrest name={nameOf(frame.picked)} logoUrl={teams[frame.picked]?.logoUrl} size={40} className="shrink-0" />
              <span className="truncate font-display text-subtitle text-fg">{nameOf(frame.picked)}</span>
            </span>
          ) : (
            <Cycler pool={frame.pool} playing={playing} draw={draw} teams={teams} />
          )}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {(["H", "A"] as const).map((venue) => {
          const games = known
            .map((k, order) => ({ ...k, order }))
            .filter((k) => k.venue === venue);
          return (
            <div key={venue} className="flex min-w-0 flex-col gap-1.5">
              <span className="text-[0.75rem] font-semibold tracking-wide text-fg-subtle uppercase">
                {venue === "H" ? "Home" : "Away"}
              </span>
              {Array.from({ length: GAMES_PER_CLUB / 2 }, (_, k) => {
                const game = games[k];
                const justFilled = Boolean(game && frame.kind === "pick" && game.opponent === frame.picked);
                return (
                  <SlotTile
                    key={k}
                    venue={venue}
                    opponent={game?.opponent ?? null}
                    name={game ? nameOf(game.opponent) : ""}
                    teams={teams}
                    justFilled={justFilled}
                    earlier={game ? game.order < frame.knownBefore : false}
                    index={index}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SlotTile({
  venue,
  opponent,
  name,
  teams,
  justFilled,
  earlier,
  index,
}: {
  venue: Venue;
  opponent: string | null;
  name: string;
  teams: DrawTeams;
  justFilled: boolean;
  earlier: boolean;
  index: number;
}) {
  return (
    <div
      className={cn(
        "flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg border px-1.5 py-1.5 sm:gap-2 sm:px-2",
        opponent ? "border-transparent bg-bg-raised" : "border-dashed border-border",
      )}
    >
      <VenuePill venue={venue} />
      {opponent ? (
        <span key={justFilled ? `p-${index}` : opponent} className={cn("flex min-w-0 items-center gap-1.5", justFilled && "draw-land")}>
          <TeamCrest name={name} logoUrl={teams[opponent]?.logoUrl} size={24} className="shrink-0" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-small font-medium text-fg" title={name}>
              <ClubName name={name} short={teams[opponent]?.shortName} />
            </span>
            {earlier ? <span className="text-[0.75rem] leading-none text-fg-subtle">drawn earlier</span> : null}
          </span>
        </span>
      ) : (
        <span className="text-small text-fg-subtle">?</span>
      )}
    </div>
  );
}

/** While an opponent is being drawn, the clubs still in the draw flick past, like balls turning in a bowl. */
function Cycler({
  pool,
  playing,
  draw,
  teams,
}: {
  pool: readonly string[];
  playing: boolean;
  draw: PublicDraw;
  teams: DrawTeams;
}) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!playing || pool.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setK((v) => v + 1), 120);
    return () => window.clearInterval(timer);
  }, [playing, pool]);
  if (!playing || pool.length === 0) return <span className="font-display text-subtitle text-fg-subtle">?</span>;
  const id = pool[k % pool.length];
  const name = draw.clubs.find((c) => c.id === id)?.name ?? id;
  return (
    <span className="flex min-w-0 items-center gap-3 opacity-60" aria-hidden="true">
      <TeamCrest name={name} logoUrl={teams[id]?.logoUrl} size={40} className="shrink-0" />
      <span className="truncate font-display text-subtitle text-fg-muted">{name}</span>
    </span>
  );
}

export function VenuePill({ venue }: { venue: Venue }) {
  return (
    <span
      title={venue === "H" ? "Home" : "Away"}
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded text-[0.75rem] font-bold",
        venue === "H" ? "bg-success/15 text-badge-success-fg" : "bg-comp-vpl/15 text-badge-vpl-fg",
      )}
    >
      {venue}
    </span>
  );
}

/** The finished draw, one row per club. */
function Summary({ draw, teams }: { draw: PublicDraw; teams: DrawTeams }) {
  return (
    <ul className="grid gap-1.5 xl:grid-cols-2">
      {draw.clubs.map((c) => (
        <li key={c.id} className="draw-card-in flex items-center gap-2 rounded-lg bg-bg-raised px-2 py-1.5">
          <TeamCrest name={c.name} logoUrl={teams[c.id]?.logoUrl} size={24} className="shrink-0" />
          <span className="w-14 shrink-0 truncate text-small font-medium text-fg sm:w-auto sm:min-w-0 sm:shrink" title={c.name}>
            <ClubName name={c.name} short={teams[c.id]?.shortName} />
          </span>
          <span className="ml-auto flex shrink-0 gap-1">
            {clubGames(draw, c.id).map((g) => {
              const opp = draw.clubs.find((x) => x.id === g.opponent);
              return (
                <span key={g.opponent} className="relative" title={`${g.venue === "H" ? "Home" : "Away"} v ${opp?.name}`}>
                  <TeamCrest name={opp?.name ?? ""} logoUrl={teams[g.opponent]?.logoUrl} size={20} />
                  <span
                    className={cn(
                      "absolute -right-1 -bottom-1 rounded bg-bg-elev px-0.5 text-[0.625rem] leading-tight font-bold",
                      g.venue === "H" ? "text-badge-success-fg" : "text-badge-vpl-fg",
                    )}
                    aria-hidden="true"
                  >
                    {g.venue}
                  </span>
                </span>
              );
            })}
          </span>
        </li>
      ))}
    </ul>
  );
}
