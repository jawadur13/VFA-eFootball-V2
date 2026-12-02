import { TeamCrest } from "@/components/public/team-crest";
import { cn } from "@/lib/utils";
import {
  BYES,
  feederLabel,
  ordinal,
  ROUNDS,
  seedsOf,
  tieById,
  TIES,
  type Entrant,
  type Tie,
  type TieId,
} from "../structure";
import type { Frame } from "../timeline";
import type { ClubView } from "./types";

/** Everything the walk-through shows for one frame: the seeds, and the bracket so far. */
export function BracketStage({
  seededBy,
  clubs,
  frame,
  index,
}: {
  /** The season the seeding comes from: "Season 08". */
  seededBy: string;
  /** In seed order. */
  clubs: ClubView[];
  frame: Frame;
  /** The frame's position, so a step's animation replays when it is landed on again. */
  index: number;
}) {
  return (
    <div className="grid gap-3 sm:gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <SeedList seededBy={seededBy} clubs={clubs} frame={frame} index={index} />
      <div className="comp-wash flex min-w-0 flex-col gap-4 rounded-2xl bg-bg-elev p-3 shadow-e2 sm:p-5">
        {/* Room for the longest step, so the bracket and the controls stay where they are. */}
        <div aria-live="polite" aria-atomic="true" className="flex min-h-34 flex-col gap-1 sm:min-h-20">
          <p key={`c-${index}`} className="draw-card-in font-display text-title text-fg">
            {frame.caption}
          </p>
          <p className="max-w-[46rem] text-small text-fg-muted">{frame.detail}</p>
        </div>
        <BracketTree clubs={clubs} frame={frame} index={index} />
      </div>
    </div>
  );
}

function SeedList({
  seededBy,
  clubs,
  frame,
  index,
}: {
  seededBy: string;
  clubs: ClubView[];
  frame: Frame;
  index: number;
}) {
  return (
    <section
      aria-label="Seeds"
      className="flex min-w-0 flex-col gap-2 rounded-xl bg-bg-elev p-2 shadow-e1 sm:p-3"
    >
      <h3 className="px-1 text-small font-semibold tracking-wide text-fg-subtle uppercase">Seeds</h3>
      <ol className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-1">
        {clubs.map((club) => {
          const known = club.seed <= frame.seeded;
          const lit = frame.lit.includes(club.seed);
          const bye = frame.byes && club.seed <= BYES;
          return (
            <li
              // A new key on the step that lights it, so its animation runs again.
              key={lit ? `${club.id}-${index}` : club.id}
              className={cn(
                "flex min-h-9 min-w-0 items-center gap-1 rounded-lg border px-1 py-1 sm:gap-2 sm:px-2 lg:min-h-11",
                known ? "border-transparent bg-bg-raised" : "border-dashed border-border",
                bye && "bg-comp-vcc/10",
                lit && "draw-pop bg-comp-vcc/25 ring-2 ring-comp-vcc",
              )}
            >
              <span className="w-4 shrink-0 text-center text-small font-bold text-fg-muted tabular-nums">
                {club.seed}
              </span>
              {known ? (
                <>
                  <TeamCrest name={club.name} logoUrl={club.logoUrl} size={22} className="shrink-0" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-small font-medium text-fg" title={club.name}>
                      <span className="lg:hidden">{club.shortName}</span>
                      <span className="hidden lg:inline">{club.name}</span>
                    </span>
                    <span className="hidden text-[0.75rem] leading-tight text-fg-subtle lg:block">
                      {club.finish === null ? `Not in ${seededBy}` : `${ordinal(club.finish)} in ${seededBy}`}
                    </span>
                  </span>
                  {bye ? (
                    <span className="hidden shrink-0 text-[0.75rem] font-semibold text-badge-vcc-fg sm:inline">
                      Bye
                    </span>
                  ) : null}
                </>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/*
  Where each tie sits from `lg`, where the whole bracket is on show: a column per
  round, and rows ordered so that a tie is level with the ones that feed it. The
  first grid row is the round names. Below `lg` the grid is two across and shows
  one round at a time.
*/
const PLACE: Record<TieId, string> = {
  "R1-3": "lg:col-start-1 lg:row-start-2",
  "R1-2": "lg:col-start-1 lg:row-start-4",
  "R1-1": "lg:col-start-1 lg:row-start-5",
  QF1: "lg:col-start-2 lg:row-start-2",
  QF4: "lg:col-start-2 lg:row-start-3",
  QF2: "lg:col-start-2 lg:row-start-4",
  QF3: "lg:col-start-2 lg:row-start-5",
  SF1: "lg:col-start-3 lg:row-start-2 lg:row-span-2",
  SF2: "lg:col-start-3 lg:row-start-4 lg:row-span-2",
  Final: "lg:col-start-4 lg:row-start-2 lg:row-span-4",
};
const COLUMN = ["lg:col-start-1", "lg:col-start-2", "lg:col-start-3", "lg:col-start-4"];

function BracketTree({ clubs, frame, index }: { clubs: ClubView[]; frame: Frame; index: number }) {
  const building = frame.kind === "round" || frame.kind === "tie";
  return (
    <div
      role="group"
      aria-label="Bracket"
      className="grid min-h-51 grid-cols-2 content-start gap-2 lg:min-h-0 lg:flex-1 lg:grid-cols-4 lg:grid-rows-[auto_repeat(4,minmax(0,1fr))] lg:content-stretch lg:gap-x-6 lg:gap-y-3"
    >
      {ROUNDS.map((round, column) => {
        const onPhone = frame.kind === "complete" || frame.round === round.key;
        return [
          <h4
            key={round.key}
            className={cn(
              "col-span-2 text-small font-semibold lg:col-span-1 lg:row-start-1",
              COLUMN[column],
              building && frame.round === round.key ? "text-badge-vcc-fg" : "text-fg-muted",
              !onPhone && "max-lg:hidden",
            )}
          >
            {round.name}
          </h4>,
          ...TIES.filter((t) => t.round === round.key).map((tie) => {
            const placed = frame.placed.includes(tie.id);
            const active = frame.active === tie.id;
            return (
              <div
                key={tie.id}
                className={cn(
                  "relative flex min-w-0 items-center",
                  PLACE[tie.id],
                  round.key === "F" && "col-span-2 lg:col-span-1",
                  !onPhone && "max-lg:hidden",
                )}
              >
                <Connector tie={tie} placed={placed} />
                <TieCard key={active ? index : "still"} tie={tie} clubs={clubs} placed={placed} active={active} />
              </div>
            );
          }),
        ];
      })}
    </div>
  );
}

/** The lines from the ties that feed this one, drawn in the gap to its left. */
function Connector({ tie, placed }: { tie: Tie; placed: boolean }) {
  const feeders = [tie.home, tie.away].filter((e) => "winnerOf" in e).length;
  const line = placed ? "border-comp-vcc" : "border-border";
  if (feeders === 0) return null;
  if (feeders === 1)
    return <span aria-hidden="true" className={cn("absolute top-1/2 right-full hidden w-6 border-t-2 lg:block", line)} />;
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "absolute -left-6 hidden w-3 rounded-r-md border-y-2 border-r-2 lg:block",
          // The middles of the two feeding ties: a quarter in from each end, less the row gap.
          "top-[calc((100%-0.75rem)/4)] bottom-[calc((100%-0.75rem)/4)]",
          line,
        )}
      />
      <span aria-hidden="true" className={cn("absolute top-1/2 right-full hidden w-3 border-t-2 lg:block", line)} />
    </>
  );
}

function TieCard({
  tie,
  clubs,
  placed,
  active,
}: {
  tie: Tie;
  clubs: ClubView[];
  placed: boolean;
  active: boolean;
}) {
  return (
    <div
      className={cn(
        "flex w-full min-w-0 flex-col gap-0.5 rounded-lg border px-2 py-1.5",
        placed ? "border-transparent bg-bg-raised" : "border-dashed border-border",
        active && "draw-land ring-2 ring-comp-vcc",
      )}
    >
      <span className="text-[0.75rem] leading-tight text-fg-subtle">{feederLabel(tie.id)}</span>
      <Side entrant={tie.home} clubs={clubs} placed={placed} />
      <Side entrant={tie.away} clubs={clubs} placed={placed} />
    </div>
  );
}

function Side({ entrant, clubs, placed }: { entrant: Entrant; clubs: ClubView[]; placed: boolean }) {
  if (!placed) return <span className="flex h-6 items-center text-small text-fg-subtle">?</span>;
  if ("seed" in entrant) {
    const club = clubs[entrant.seed - 1];
    return (
      <span className="flex h-6 min-w-0 items-center gap-1.5">
        <span className="w-4 shrink-0 text-center text-[0.75rem] font-bold text-fg-muted tabular-nums">
          {entrant.seed}
        </span>
        <TeamCrest name={club.name} logoUrl={club.logoUrl} size={20} className="shrink-0" />
        <span className="truncate text-small font-medium text-fg" title={club.name}>
          <span className="sm:hidden lg:inline xl:hidden">{club.shortName}</span>
          <span className="hidden sm:inline lg:hidden xl:inline">{club.name}</span>
        </span>
      </span>
    );
  }
  const from = seedsOf(entrant).map((seed) => clubs[seed - 1]);
  return (
    <span className="flex h-6 min-w-0 items-center gap-1.5" title={from.map((c) => c.name).join(", ")}>
      {tieById(entrant.winnerOf).round === "R1" ? (
        <span className="hidden shrink-0 -space-x-1 xl:flex" aria-hidden="true">
          {from.map((c) => (
            <TeamCrest key={c.id} name={c.name} logoUrl={c.logoUrl} size={18} />
          ))}
        </span>
      ) : null}
      <span className="truncate text-small text-fg-muted">Winner of {feederLabel(entrant.winnerOf)}</span>
    </span>
  );
}
