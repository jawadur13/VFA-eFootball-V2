import Link from "next/link";
import { TeamCrest } from "./team-crest";
import { FormGuide } from "./form-guide";
import type { StandingRow } from "@/server/public/standings";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type { StandingRow };

/** Standings table: pos, team, P W D L GF GA GD Pts, and last-5 form. */
export function StandingsTable({
  rows,
  showForm = true,
}: {
  rows: StandingRow[];
  showForm?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-border bg-bg-elev p-6 text-center text-sm text-fg-muted">
        No standings yet — they appear once matches are played.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      {/* Wide by nature: scroll rather than squeeze, and drop the form guide
          on small screens where it is the least useful column. */}
      <Table className="min-w-[560px]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">#</TableHead>
            <TableHead>Team</TableHead>
            <TableHead className="w-10 text-center">P</TableHead>
            <TableHead className="w-10 text-center">W</TableHead>
            <TableHead className="w-10 text-center">D</TableHead>
            <TableHead className="w-10 text-center">L</TableHead>
            <TableHead className="w-12 text-center">GF</TableHead>
            <TableHead className="w-12 text-center">GA</TableHead>
            <TableHead className="w-12 text-center">GD</TableHead>
            <TableHead className="w-12 text-center font-semibold">Pts</TableHead>
            {showForm ? (
              <TableHead className="hidden w-32 md:table-cell">Form</TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.teamId}>
              <TableCell className="tnum text-fg-muted">
                {r.rank ?? "—"}
              </TableCell>
              <TableCell>
                {r.teamSlug ? (
                  <Link
                    href={`/teams/${r.teamSlug}`}
                    className="flex items-center gap-2 font-medium text-fg hover:underline"
                  >
                    <TeamCrest
                      name={r.teamName}
                      logoUrl={r.teamLogo}
                      size={22}
                    />
                    {r.teamName}
                  </Link>
                ) : (
                  <span className="flex items-center gap-2 font-medium text-fg">
                    <TeamCrest
                      name={r.teamName}
                      logoUrl={r.teamLogo}
                      size={22}
                    />
                    {r.teamName}
                  </span>
                )}
              </TableCell>
              <TableCell className="tnum text-center">{r.played}</TableCell>
              <TableCell className="tnum text-center">{r.won}</TableCell>
              <TableCell className="tnum text-center">{r.drawn}</TableCell>
              <TableCell className="tnum text-center">{r.lost}</TableCell>
              <TableCell className="tnum text-center">{r.goalsFor}</TableCell>
              <TableCell className="tnum text-center">
                {r.goalsAgainst}
              </TableCell>
              <TableCell className="tnum text-center">
                {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
              </TableCell>
              <TableCell className="tnum text-center font-semibold text-fg">
                {r.points}
              </TableCell>
              {showForm ? (
                <TableCell className="hidden md:table-cell">
                  <FormGuide results={r.form} />
                </TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
