import Link from "next/link";
import { requireAdmin, can } from "@/server/auth";
import { getCurrentSeason } from "@/server/public/seasons";
import { findLevelClusters } from "@/server/admin/tie-breaks";
import { listAdjustableTables, listAdjustments } from "@/server/admin/adjustments";
import { NoAccess } from "@/components/admin/no-access";
import { EmptyState } from "@/components/public/empty-state";
import { TieCard } from "./tie-card";
import { AdjustmentsPanel } from "./adjustments-panel";

export const metadata = { title: "Standings — VFA Admin" };

/**
 * Two different powers over the same tables, so each section appears only for
 * the admin who holds it: ordering clubs that are exactly level is bookkeeping,
 * docking a club points is a disciplinary act.
 */
export default async function AdminStandingsPage() {
  const actor = await requireAdmin();
  const mayResolve = can(actor, "standings.resolve");
  const mayAdjust = can(actor, "standings.adjust");
  if (!mayResolve && !mayAdjust) return <NoAccess capability="standings.resolve" />;

  const season = await getCurrentSeason();
  if (!season) return <EmptyState>No season is running yet.</EmptyState>;

  const [clusters, tables, adjustments] = await Promise.all([
    mayResolve ? findLevelClusters(season.id) : Promise.resolve([]),
    mayAdjust ? listAdjustableTables(season.id) : Promise.resolve([]),
    mayAdjust ? listAdjustments(season.id) : Promise.resolve([]),
  ]);
  const undecided = clusters.filter((c) => !c.resolved);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-fg">Standings</h1>
        <p className="max-w-2xl text-body text-fg-muted">
          Tables are derived from results and rank themselves. The two things an
          admin decides are here: the order of clubs the database cannot
          separate, and points docked or awarded by ruling.
        </p>
      </div>

      {mayResolve ? (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-fg">Clubs that are level</h2>
            <p className="max-w-2xl text-body text-fg-muted">
              Only clubs still exactly level after points, goal difference, goals
              scored and head-to-head appear here — and a decision is dropped
              automatically once a result separates them, so nothing outlives its
              reason.
            </p>
          </div>

          {clusters.length === 0 ? (
            <EmptyState>Nothing to decide — every table separates on its own.</EmptyState>
          ) : (
            <>
              {undecided.length > 0 ? (
                <p className="rounded-lg border border-warning/40 bg-warning/5 p-3 text-body text-fg-body">
                  {undecided.length} tie{undecided.length === 1 ? "" : "s"} still
                  ordered alphabetically. Until you decide, that is what{" "}
                  <Link href="/standings" className="underline">
                    the public table
                  </Link>{" "}
                  shows.
                </p>
              ) : null}

              <div className="flex flex-col gap-4">
                {clusters.map((cluster) => (
                  <TieCard key={cluster.key} cluster={cluster} />
                ))}
              </div>
            </>
          )}
        </section>
      ) : null}

      {mayAdjust ? (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-fg">Points adjustments</h2>
            <p className="max-w-2xl text-body text-fg-muted">
              Dock a club points, or award some back (rulebook §15.2). The
              deduction shows on the public table with an asterisk and the reason
              is printed underneath, because a table whose points do not follow
              from its own results reads as a bug.
            </p>
          </div>

          <AdjustmentsPanel tables={tables} adjustments={adjustments} />
        </section>
      ) : null}
    </div>
  );
}
