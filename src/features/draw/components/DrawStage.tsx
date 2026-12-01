"use client";

import { useEffect, useState } from "react";
import { Check, Ticket } from "lucide-react";
import { TeamCrest } from "@/components/public/team-crest";
import { cn } from "@/lib/utils";
import { clubFixtures, POTS, potClubs, type DrawRecord, type PotNo, type Venue } from "../model";
import { chipState, type ChipState, type Frame } from "../timeline";
import type { DrawTeams } from "./types";

/**
 * Everything the replay shows for one frame: the three pots and the card in the
 * middle (the tickets, the club being drawn, or the finished draw). It holds no
 * state of the draw; the frame says it all.
 */
export function DrawStage({
  record,
  teams,
  frame,
  index,
  playing,
}: {
  record: DrawRecord;
  teams: DrawTeams;
  frame: Frame;
  /** The frame's position, so a step's animation replays when it is landed on again. */
  index: number;
  playing: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {POTS.map((pot) => (
          <PotPanel key={pot} pot={pot} record={record} teams={teams} frame={frame} index={index} />
        ))}
      </div>
      <CenterCard record={record} teams={teams} frame={frame} index={index} playing={playing} />
    </div>
  );
}

function PotPanel({
  pot,
  record,
  teams,
  frame,
  index,
}: {
  pot: PotNo;
  record: DrawRecord;
  teams: DrawTeams;
  frame: Frame;
  index: number;
}) {
  const ids = potClubs(record, pot);
  const optionOrder = frame.kind === "options" ? frame.options : [];
  return (
    <section
      aria-label={`Pot ${pot}`}
      className="flex min-w-0 flex-col gap-1.5 rounded-xl bg-bg-elev p-1.5 shadow-e1 sm:gap-2 sm:p-2.5"
    >
      <h3 className="px-1 text-small font-semibold tracking-wide text-fg-subtle uppercase">
        Pot {pot}
      </h3>
      <ul className="flex flex-col gap-1.5">
        {ids.map((id) => {
          const state = chipState(frame, id, pot);
          return (
            <li key={id}>
              <ClubChip
                // A new key on the step that changes this chip, so its animation runs again.
                key={state === "picked" || state === "ticket" || state === "current" ? `${id}-${index}` : id}
                name={record.clubs.find((c) => c.id === id)?.name ?? id}
                team={teams[id]}
                state={state}
                scanIndex={Math.max(0, optionOrder.indexOf(id))}
                ticketLabel={frame.tickets[id] ? record.ticketTypes[frame.tickets[id]].label : null}
                filled={frame.slots[id].filter((v) => v !== null).length}
                total={frame.slots[id].length}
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
  drawn: "bg-bg-raised opacity-60",
  current: "bg-comp-vcl/20 ring-2 ring-comp-vcl draw-pop",
  option: "bg-comp-vcl/15 ring-1 ring-comp-vcl/70 draw-scan",
  ruledOut: "bg-bg-raised opacity-50 outline-1 outline-dashed outline-fg-subtle",
  picked: "bg-comp-vcl/30 ring-2 ring-comp-vcl draw-pop",
  dim: "bg-bg-raised opacity-35",
  ticket: "bg-bg-raised ring-2 ring-warning draw-pop",
};

/** The club's code on a phone, where three pots share the width; its name from `sm` up. */
function ClubName({ name, short }: { name: string; short: string | undefined }) {
  return (
    <>
      <span className="sm:hidden">{short ?? name}</span>
      <span className="hidden sm:inline">{name}</span>
    </>
  );
}

function ClubChip({
  name,
  team,
  state,
  scanIndex,
  ticketLabel,
  filled,
  total,
}: {
  name: string;
  team: DrawTeams[string] | undefined;
  state: ChipState;
  scanIndex: number;
  ticketLabel: string | null;
  filled: number;
  total: number;
}) {
  return (
    <div
      style={{ ["--i" as string]: scanIndex }}
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-lg px-1.5 py-1.5 transition-opacity duration-300 sm:px-2",
        CHIP[state],
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <TeamCrest name={name} logoUrl={team?.logoUrl} size={24} className="shrink-0" />
        <span className="min-w-0 truncate text-small font-medium text-fg" title={name}>
          <ClubName name={name} short={team?.shortName} />
        </span>
        {state === "drawn" ? (
          <Check className="ml-auto hidden size-3.5 shrink-0 text-success sm:block" aria-label="drawn" />
        ) : null}
      </div>
      <div className="flex items-center gap-1.5">
        <span className="hidden w-9 shrink-0 font-mono text-[0.75rem] leading-none text-fg-muted sm:inline">
          {ticketLabel ?? ""}
        </span>
        <span className="flex gap-0.5" aria-label={`${filled} of ${total} opponents drawn`}>
          {Array.from({ length: total }, (_, k) => (
            <span
              key={k}
              className={cn("size-1.5 rounded-full", k < filled ? "bg-comp-vcl" : "bg-fg-subtle/30")}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

function CenterCard({
  record,
  teams,
  frame,
  index,
  playing,
}: {
  record: DrawRecord;
  teams: DrawTeams;
  frame: Frame;
  index: number;
  playing: boolean;
}) {
  return (
    <div
      style={{ ["--comp" as string]: "var(--comp-vcl)" }}
      className="comp-wash flex min-h-[23rem] flex-col gap-4 rounded-2xl bg-bg-elev p-4 shadow-e2 sm:min-h-[21rem] sm:p-6"
    >
      <div aria-live="polite" aria-atomic="true" className="flex flex-col gap-1">
        <p key={`c-${index}`} className="draw-card-in font-display text-title text-fg">
          {frame.caption}
        </p>
        {frame.detail ? <p className="text-small text-fg-muted">{frame.detail}</p> : null}
      </div>
      {frame.kind === "intro" ? <Intro record={record} /> : null}
      {frame.kind === "ticketsIntro" || frame.kind === "ticket" ? (
        <Tickets record={record} teams={teams} frame={frame} index={index} />
      ) : null}
      {frame.current ? (
        <ClubCard record={record} teams={teams} frame={frame} index={index} playing={playing} />
      ) : null}
      {frame.kind === "complete" ? <Summary record={record} teams={teams} /> : null}
    </div>
  );
}

function Intro({ record }: { record: DrawRecord }) {
  return (
    <ul className="grid gap-2 text-small text-fg-muted sm:grid-cols-3">
      <li className="rounded-lg bg-bg-raised p-3">
        <span className="font-semibold text-fg">Pots</span> — seeds 1–4, 5–8 and 9–11 by the Season
        08 VPL table. {record.clubs.find((c) => c.seasonEightFinish === null)?.name ?? "A new club"}{" "}
        is new, so seeded last.
      </li>
      <li className="rounded-lg bg-bg-raised p-3">
        <span className="font-semibold text-fg">Tickets</span> — in Pots 1 and 2, each club draws the
        shape of its six games: 2·2·2, or one more from the other top pot and one fewer from Pot 3.
      </li>
      <li className="rounded-lg bg-bg-raised p-3">
        <span className="font-semibold text-fg">Balls</span> — then club by club, every open slot is
        drawn from the clubs that can still go there.
      </li>
    </ul>
  );
}

function Tickets({
  record,
  teams,
  frame,
  index,
}: {
  record: DrawRecord;
  teams: DrawTeams;
  frame: Frame;
  index: number;
}) {
  const pot = frame.ticketPot;
  if (pot === null) return null;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {potClubs(record, pot).map((id) => {
        const ticket = frame.tickets[id];
        const name = record.clubs.find((c) => c.id === id)?.name ?? id;
        const just = frame.ticketJust === id;
        return (
          <li key={id} className="flex flex-col items-center gap-2">
            {ticket ? (
              <div
                key={just ? `t-${index}` : id}
                className={cn(
                  "flex h-24 w-full flex-col items-center justify-center gap-1 rounded-xl border-2 bg-bg-raised p-2 text-center",
                  just ? "draw-flip border-warning" : "border-border",
                )}
              >
                <span className="font-mono text-title font-bold text-fg">
                  {record.ticketTypes[ticket].label}
                </span>
                <span className="text-[0.75rem] leading-tight text-fg-muted">
                  {ticket === "standard" ? "Two from each pot" : record.ticketTypes[ticket].note}
                </span>
              </div>
            ) : (
              <div className="flex h-24 w-full items-center justify-center rounded-xl border-2 border-dashed border-border bg-bg-raised">
                <Ticket className="size-7 text-fg-subtle" aria-label="Ticket not drawn yet" />
              </div>
            )}
            <span className="flex min-w-0 items-center gap-1.5 text-small text-fg">
              <TeamCrest name={name} logoUrl={teams[id]?.logoUrl} size={20} className="shrink-0" />
              <span className="truncate">
                <ClubName name={name} short={teams[id]?.shortName} />
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function ClubCard({
  record,
  teams,
  frame,
  index,
  playing,
}: {
  record: DrawRecord;
  teams: DrawTeams;
  frame: Frame;
  index: number;
  playing: boolean;
}) {
  const id = frame.current as string;
  const club = record.clubs.find((c) => c.id === id);
  const ticket = record.tickets[id];
  const slots = record.slots[id];
  // Each ball replays its entrance; picks within the same ball do not.
  const ballIndex = frame.drawn.length;
  return (
    <div key={`ball-${ballIndex}`} className="draw-card-in flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <TeamCrest name={club?.name ?? id} logoUrl={teams[id]?.logoUrl} size={64} className="shrink-0" />
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-display text-subtitle text-fg">{club?.name}</span>
          <span className="text-small text-fg-muted">
            Pot {club?.pot} · Ticket <span className="font-mono">{record.ticketTypes[ticket].label}</span>
          </span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {POTS.map((pot) => (
          <div key={pot} className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[0.75rem] font-semibold tracking-wide text-fg-subtle uppercase">
              v Pot {pot}
            </span>
            {slots.map((slot, k) =>
              slot.pot === pot ? (
                <SlotTile
                  key={k}
                  venue={slot.venue}
                  opponent={frame.slots[id][k]}
                  record={record}
                  teams={teams}
                  active={frame.activeSlot === k}
                  justFilled={frame.kind === "pick" && frame.activeSlot === k}
                  earlier={frame.prefilledOnCard.includes(k)}
                  options={frame.activeSlot === k && frame.kind === "options" ? frame.options : []}
                  playing={playing}
                  index={index}
                />
              ) : null,
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function SlotTile({
  venue,
  opponent,
  record,
  teams,
  active,
  justFilled,
  earlier,
  options,
  playing,
  index,
}: {
  venue: Venue;
  opponent: string | null;
  record: DrawRecord;
  teams: DrawTeams;
  active: boolean;
  justFilled: boolean;
  earlier: boolean;
  options: readonly string[];
  playing: boolean;
  index: number;
}) {
  const name = (id: string) => record.clubs.find((c) => c.id === id)?.name ?? id;
  return (
    <div
      className={cn(
        "flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg border px-1.5 py-1.5 sm:gap-2 sm:px-2",
        opponent ? "border-transparent bg-bg-raised" : "border-dashed border-border",
        active && !opponent && "draw-pulse border-comp-vcl",
      )}
    >
      <VenuePill venue={venue} />
      {opponent ? (
        <span key={justFilled ? `p-${index}` : opponent} className={cn("flex min-w-0 items-center gap-1.5", justFilled && "draw-land")}>
          <TeamCrest name={name(opponent)} logoUrl={teams[opponent]?.logoUrl} size={24} className="shrink-0" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-small font-medium text-fg" title={name(opponent)}>
              <ClubName name={name(opponent)} short={teams[opponent]?.shortName} />
            </span>
            {earlier ? <span className="text-[0.75rem] leading-none text-fg-subtle">drawn earlier</span> : null}
          </span>
        </span>
      ) : active && options.length > 0 ? (
        <Cycler options={options} playing={playing} record={record} teams={teams} />
      ) : (
        <span className="text-small text-fg-subtle">?</span>
      )}
    </div>
  );
}

/** While a slot is being drawn, the clubs in its bowl flick past, like balls turning in a bowl. */
function Cycler({
  options,
  playing,
  record,
  teams,
}: {
  options: readonly string[];
  playing: boolean;
  record: DrawRecord;
  teams: DrawTeams;
}) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!playing || options.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setK((v) => v + 1), 140);
    return () => window.clearInterval(timer);
  }, [playing, options]);
  if (!playing || options.length < 2) return <span className="text-small text-fg-subtle">?</span>;
  const id = options[k % options.length];
  const name = record.clubs.find((c) => c.id === id)?.name ?? id;
  return (
    <span className="flex min-w-0 items-center gap-1.5 opacity-60" aria-hidden="true">
      <TeamCrest name={name} logoUrl={teams[id]?.logoUrl} size={24} className="shrink-0" />
      <span className="truncate text-small text-fg-muted">
        <ClubName name={name} short={teams[id]?.shortName} />
      </span>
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
function Summary({ record, teams }: { record: DrawRecord; teams: DrawTeams }) {
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2">
      {record.clubs.map((c) => (
        <li key={c.id} className="draw-card-in flex items-center gap-2 rounded-lg bg-bg-raised px-2 py-1.5">
          <TeamCrest name={c.name} logoUrl={teams[c.id]?.logoUrl} size={24} className="shrink-0" />
          <span className="w-14 shrink-0 truncate text-small font-medium text-fg sm:w-auto sm:min-w-0 sm:shrink" title={c.name}>
            <ClubName name={c.name} short={teams[c.id]?.shortName} />
          </span>
          <span className="ml-auto flex gap-1">
            {clubFixtures(record, c.id).map((g) => {
              const opp = record.clubs.find((x) => x.id === g.opponent);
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
