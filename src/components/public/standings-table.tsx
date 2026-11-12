import { TeamCrest } from "./team-crest";
import { FormGuide } from "./form-guide";
import { EmptyState } from "./empty-state";
import { cn } from "@/lib/utils";
import { ResponsiveTable, type Column } from "@/components/ui/responsive-table";
import type { Adjustment, StandingRow } from "@/server/public/standings";
import { formatGoalDiff } from "./standings-table.logic";

export type { StandingRow };

/**
 * Standings table: pos, team, P W D L GF GA GD Pts, and last-5 form.
 *
 * Columns drop by the table's own width (container queries), not the screen's:
 * a phone gets # · team · P · GD · Pts · form with no sideways scroll, a
 * tablet adds W/D/L, and everything shows from a 36rem container. The rank and
 * team stay pinned if there is ever more to scroll to.
 *
 * The points column shows the **total**, which is what the table is ranked on.
 * Where an admin has docked or awarded points it carries an asterisk and the
 * ruling is spelled out under the table — a table whose points do not follow
 * from its own W/D/L reads as a bug unless it says why.
 *
 * No zones (champion / qualification / relegation) are drawn: nothing in the
 * competition configuration says how many places carry what, so a coloured
 * edge would be an invention.
 */
export function StandingsTable({
  rows,
  adjustments = [],
  showForm = true,
  highlight,
  caption = "League standings",
  className,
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
  /** Names the table for screen readers; give groups their own. */
  caption?: string;
  className?: string;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState className="p-6">
        No standings yet — they appear once matches are played.
      </EmptyState>
    );
  }

  const points = (r: StandingRow) => (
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

  const columns: Column<StandingRow>[] = [
    {
      key: "rank",
      header: "#",
      srHeader: "Position",
      priority: 1,
      sticky: true,
      width: "2rem",
      align: "center",
      cell: (r) => <span className="text-rank text-fg-muted">{r.rank ?? "—"}</span>,
    },
    {
      key: "team",
      header: "Team",
      priority: 1,
      sticky: true,
      align: "left",
      cell: (r) => (
        <span
          className={cn(
            "flex items-center gap-2 font-medium text-fg",
            highlight?.has(r.teamId) && "-mx-1.5 rounded-md bg-bg-hover px-1.5 py-1 font-bold underline decoration-accent-blue decoration-2 underline-offset-4",
          )}
        >
          <TeamCrest name={r.teamName} logoUrl={r.teamLogo} size={22} />
          {/* The full name only from a container wide enough to hold it whole; the short name below that. Never truncated. */}
          <span className="@lg:hidden">{r.teamShort}</span>
          <span className="hidden @lg:inline">{r.teamName}</span>
        </span>
      ),
    },
    { key: "p", header: "P", srHeader: "Played", priority: 1, align: "center", cell: (r) => r.played },
    { key: "w", header: "W", srHeader: "Won", priority: 2, align: "center", cell: (r) => r.won },
    { key: "d", header: "D", srHeader: "Drawn", priority: 2, align: "center", cell: (r) => r.drawn },
    { key: "l", header: "L", srHeader: "Lost", priority: 2, align: "center", cell: (r) => r.lost },
    { key: "gf", header: "GF", srHeader: "Goals for", priority: 3, align: "center", cell: (r) => r.goalsFor },
    { key: "ga", header: "GA", srHeader: "Goals against", priority: 3, align: "center", cell: (r) => r.goalsAgainst },
    {
      key: "gd",
      header: "GD",
      srHeader: "Goal difference",
      priority: 1,
      align: "center",
      cell: (r) => formatGoalDiff(r.goalDiff),
    },
    {
      key: "pts",
      header: "Pts",
      srHeader: "Points",
      priority: 1,
      align: "center",
      cell: (r) => <span className="text-stat text-fg">{points(r)}</span>,
    },
  ];
  if (showForm) {
    columns.push({
      key: "form",
      header: "Form",
      priority: 1,
      align: "left",
      cell: (r) => <FormGuide results={r.form} compact />,
    });
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <ResponsiveTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.teamId}
        caption={caption}
        rowHref={(r) => (r.teamSlug ? `/teams/${r.teamSlug}` : "")}
        rowLabel={(r) => `${r.teamName}, position ${r.rank ?? "unranked"}`}
        rowClub={(r) => r.teamId}
      />

      {adjustments.length > 0 ? (
        <ul className="flex flex-col gap-1 px-1 text-small text-fg-muted">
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
    </div>
  );
}
