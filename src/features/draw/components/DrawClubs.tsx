import Link from "next/link";
import { TeamCrest } from "@/components/public/team-crest";
import { VenuePill } from "@/components/public/venue-pill";
import { clubGames, type PublicDraw } from "../public";
import type { DrawTeams } from "./types";

/** Club by club: each club's six opponents, home then away. */
export function DrawClubs({ draw, teams }: { draw: PublicDraw; teams: DrawTeams }) {
  const club = (id: string) => draw.clubs.find((c) => c.id === id);
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {draw.clubs.map((c) => (
        <li key={c.id} className="flex flex-col gap-3 rounded-xl bg-bg-elev p-4 shadow-e1">
          <div className="flex items-center gap-3">
            <TeamCrest name={c.name} logoUrl={teams[c.id]?.logoUrl} size={40} className="shrink-0" />
            <Link href={`/teams/${teams[c.id]?.slug ?? c.slug}`} className="min-w-0 truncate font-semibold text-fg hover:underline">
              {c.name}
            </Link>
          </div>
          <ul className="flex flex-col gap-1.5">
            {clubGames(draw, c.id).map((g) => {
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
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}
