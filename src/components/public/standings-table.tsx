import Link from "next/link";
import { TeamCrest } from "./team-crest";
import { FormGuide } from "./form-guide";
import { EmptyState } from "./empty-state";
import { Surface } from "@/components/ui/surface";
import type { Adjustment, StandingRow } from "@/server/public/standings";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type { StandingRow };

/**
 * Standings table: pos, team, P W D L GF GA GD Pts, and last-5 form.
 *
 * The points column shows the **total**, which is what the table is ranked on.
 * Where an admin has docked or awarded points it carries an asterisk and the
 * ruling is spelled out under the table — a table whose points do not follow
 * from its own W/D/L reads as a bug unless it says why.
 */
export function StandingsTable({
  rows,
  adjustments = [],
  showForm = true,
  highlight,
}: {
  rows: StandingRow[];
  adjustments?: Adjustment[];
  showForm?: boolean;
  /**
   * Clubs to mark, by id.
   *
   * A search over a league table must not remove the other rows — a position
   * with nothing above or below it is not a position. So the table stays
   * whole and the club you asked for is picked out of it.
   */
  highlight?: ReadonlySet<string>;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState className="p-6">
        No standings yet — they appear once matches are played.
      </EmptyState>
    );
  }

  return (
    <Surface pad="none" className="overflow-x-auto">
      {/* Wide by nature: scroll rather than squeeze, and drop the form guide
          on small screens where it is the least useful column. */}
      <Table className="sm:min-w-[560px]">
        <TableCaption className="sr-only">League standings</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead className="sticky left-0 z-10 w-10 bg-bg-elev text-small text-fg-subtle">#</TableHead>
            <TableHead className="sticky left-10 z-10 bg-bg-elev text-small text-fg-subtle">Team</TableHead>
            <TableHead className="w-12 text-center font-semibold sm:hidden">Pts</TableHead>
            <TableHead className="w-10 text-center">P</TableHead>
            <TableHead className="w-10 text-center">W</TableHead>
            <TableHead className="w-10 text-center">D</TableHead>
            <TableHead className="w-10 text-center">L</TableHead>
            <TableHead className="hidden w-12 text-center sm:table-cell">GF</TableHead>
            <TableHead className="hidden w-12 text-center sm:table-cell">GA</TableHead>
            <TableHead className="w-12 text-center">GD</TableHead>
            <TableHead className="hidden w-12 text-center font-semibold sm:table-cell">Pts</TableHead>
            {showForm ? (
              <TableHead className="hidden w-32 md:table-cell">Form</TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            // A sticky cell is opaque, so it has to carry the row highlight itself.
            const stickyBg = highlight?.has(r.teamId) ? "bg-bg-hover" : "bg-bg-elev";
            const points = (
              <>
                {r.totalPoints}
                {r.adjustment !== 0 ? (
                  <span
                    aria-hidden
                    className="text-warning"
                    title={`${r.adjustment > 0 ? "+" : ""}${r.adjustment} points — see below`}
                  >
                    *
                  </span>
                ) : null}
                {r.adjustment !== 0 ? <span className="sr-only">points adjusted</span> : null}
              </>
            );
            return (
            <TableRow
              key={r.teamId}
              className={highlight?.has(r.teamId) ? "bg-bg-hover" : undefined}
            >
              <TableCell className={`sticky left-0 z-10 text-rank text-fg-muted ${stickyBg}`}>{r.rank ?? "—"}</TableCell>
              <TableCell className={`sticky left-10 z-10 ${stickyBg}`}>
                {r.teamSlug ? (
                  <Link
                    href={`/teams/${r.teamSlug}`}
                    className="flex items-center gap-2 font-medium text-fg hover:underline"
                  >
                    <TeamCrest name={r.teamName} logoUrl={r.teamLogo} size={22} />
                    <span className="max-w-[9rem] truncate sm:max-w-none">{r.teamName}</span>
                  </Link>
                ) : (
                  <span className="flex items-center gap-2 font-medium text-fg">
                    <TeamCrest name={r.teamName} logoUrl={r.teamLogo} size={22} />
                    <span className="max-w-[9rem] truncate sm:max-w-none">{r.teamName}</span>
                  </span>
                )}
              </TableCell>
              <TableCell className="text-stat text-center text-fg sm:hidden">{points}</TableCell>
              <TableCell className="tnum text-center">{r.played}</TableCell>
              <TableCell className="tnum text-center">{r.won}</TableCell>
              <TableCell className="tnum text-center">{r.drawn}</TableCell>
              <TableCell className="tnum text-center">{r.lost}</TableCell>
              <TableCell className="tnum hidden text-center sm:table-cell">{r.goalsFor}</TableCell>
              <TableCell className="tnum hidden text-center sm:table-cell">{r.goalsAgainst}</TableCell>
              <TableCell className="tnum text-center">
                {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
              </TableCell>
              <TableCell className="text-stat hidden text-center text-fg sm:table-cell">
                {points}
              </TableCell>
              {showForm ? (
                <TableCell className="hidden md:table-cell">
                  <FormGuide results={r.form} />
                </TableCell>
              ) : null}
            </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {adjustments.length > 0 ? (
        <ul className="flex flex-col gap-1 border-t border-border px-4 py-3 text-small text-fg-muted">
          {adjustments.map((adjustment, index) => (
            <li key={index}>
              <span aria-hidden className="text-warning">
                *
              </span>{" "}
              <span className="font-medium text-fg-body">{adjustment.teamName}</span>{" "}
              <span className="tnum">
                {adjustment.points > 0 ? "+" : ""}
                {adjustment.points}
              </span>{" "}
              {Math.abs(adjustment.points) === 1 ? "point" : "points"} —{" "}
              {adjustment.reason}
            </li>
          ))}
        </ul>
      ) : null}
    </Surface>
  );
}
