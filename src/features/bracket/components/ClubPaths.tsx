import Link from "next/link";
import { TeamCrest } from "@/components/public/team-crest";
import { VenuePill } from "@/components/public/venue-pill";
import { BYES, ordinal, pathOf, ROUNDS, type PathStep } from "../structure";
import type { ClubView } from "./types";

/** Club by club: its seed, where it starts, and who can be waiting in each round. */
export function ClubPaths({ clubs, seededBy }: { clubs: ClubView[]; seededBy: string }) {
  return (
    <section aria-labelledby="bracket-clubs" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="bracket-clubs" className="font-display text-title text-fg">
          Every club&apos;s road to the Final
        </h2>
        <p className="max-w-[46rem] text-small text-fg-muted">
          Who each club can meet in each round. Where several are shown, the results decide which one it is. H is
          home and A is away, where that is already certain.
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {clubs.map((club) => (
          <li key={club.id} className="flex flex-col gap-3 rounded-xl bg-bg-elev p-4 shadow-e1">
            <div className="flex items-center gap-3">
              <TeamCrest name={club.name} logoUrl={club.logoUrl} size={40} className="shrink-0" />
              <div className="flex min-w-0 flex-col">
                <Link href={`/teams/${club.slug}`} className="truncate font-semibold text-fg hover:underline">
                  {club.name}
                </Link>
                <span className="text-small text-fg-muted">
                  Seed {club.seed} ·{" "}
                  {club.finish === null ? `not in ${seededBy}` : `${ordinal(club.finish)} in ${seededBy}`}
                </span>
              </div>
            </div>
            <ol className="flex flex-col gap-2">
              {club.seed <= BYES ? (
                <li className={ROW}>
                  <RoundCode round="R1" />
                  <span className="pl-7 text-fg-muted">Bye to the Quarter-finals</span>
                </li>
              ) : null}
              {pathOf(club.seed).map((step) => (
                <li key={step.tie} className={ROW}>
                  <RoundCode round={step.round} />
                  <Opponents step={step} clubs={clubs} />
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </section>
  );
}

const ROW = "grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-2 text-small leading-6";

function RoundCode({ round }: { round: PathStep["round"] }) {
  return (
    <abbr title={ROUNDS.find((r) => r.key === round)?.name} className="font-semibold text-fg-subtle no-underline">
      {round}
    </abbr>
  );
}

function Opponents({ step, clubs }: { step: PathStep; clubs: ClubView[] }) {
  const opponents = step.opponents.map((seed) => clubs[seed - 1]);
  const [only] = opponents;
  return (
    <span className="flex min-w-0 items-start gap-2">
      <span className="grid h-6 w-5 shrink-0 place-items-center">
        {step.venue === "either" ? null : <VenuePill venue={step.venue} />}
      </span>
      {opponents.length === 1 ? (
        <span className="flex min-w-0 items-center gap-1.5">
          <TeamCrest name={only.name} logoUrl={only.logoUrl} size={20} className="shrink-0" />
          <span className="truncate text-fg">{only.name}</span>
        </span>
      ) : (
        <span className="grid min-w-0 flex-1 grid-cols-3 gap-x-2">
          {opponents.map((o) => (
            <span key={o.id} title={o.name} className="flex min-w-0 items-center gap-1">
              <TeamCrest name={o.name} logoUrl={o.logoUrl} size={18} className="shrink-0" />
              <span className="truncate text-fg-muted" aria-hidden="true">
                {o.shortName}
              </span>
              <span className="sr-only">{o.name}</span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
