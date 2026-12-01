import Link from "next/link";
import { TeamCrest } from "@/components/public/team-crest";
import { clubFixtures, POTS, potClubs, type DrawRecord } from "../model";
import { VenuePill } from "./DrawStage";
import type { DrawTeams } from "./types";

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

/** Club by club: each club's ticket and its six opponents, home and away. */
export function DrawClubs({ record, teams }: { record: DrawRecord; teams: DrawTeams }) {
  const club = (id: string) => record.clubs.find((c) => c.id === id);
  return (
    <div className="flex flex-col gap-6">
      {POTS.map((pot) => (
        <section key={pot} aria-labelledby={`draw-pot-${pot}`} className="flex flex-col gap-3">
          <h3 id={`draw-pot-${pot}`} className="font-display text-subtitle text-fg">
            Pot {pot}
          </h3>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {potClubs(record, pot).map((id) => {
              const c = club(id);
              if (!c) return null;
              const ticket = record.tickets[id];
              return (
                <li key={id} className="flex flex-col gap-3 rounded-xl bg-bg-elev p-4 shadow-e1">
                  <div className="flex items-center gap-3">
                    <TeamCrest name={c.name} logoUrl={teams[id]?.logoUrl} size={40} className="shrink-0" />
                    <div className="flex min-w-0 flex-col">
                      <Link
                        href={`/teams/${teams[id]?.slug ?? c.slug}`}
                        className="truncate font-semibold text-fg hover:underline"
                      >
                        {c.name}
                      </Link>
                      <span className="text-small text-fg-muted">
                        Seed {c.seed} ·{" "}
                        {c.seasonEightFinish === null
                          ? "new this season"
                          : `${ordinal(c.seasonEightFinish)} in Season 08`}
                      </span>
                    </div>
                  </div>
                  <p className="text-small text-fg-muted">
                    Ticket <span className="font-mono font-semibold text-fg">{record.ticketTypes[ticket].label}</span>
                    {ticket === "standard" ? " · two from each pot" : ` · ${record.ticketTypes[ticket].note}`}
                  </p>
                  <ul className="flex flex-col gap-1.5">
                    {clubFixtures(record, id).map((g) => {
                      const o = club(g.opponent);
                      return (
                        <li key={g.opponent} className="flex min-h-9 items-center gap-2">
                          <VenuePill venue={g.venue} />
                          <TeamCrest name={o?.name ?? ""} logoUrl={teams[g.opponent]?.logoUrl} size={20} className="shrink-0" />
                          <Link
                            href={`/teams/${teams[g.opponent]?.slug ?? o?.slug}`}
                            className="min-w-0 truncate text-small text-fg hover:underline"
                          >
                            {o?.name}
                          </Link>
                          <span className="ml-auto shrink-0 text-[0.75rem] text-fg-subtle">Pot {g.pot}</span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
