import Link from "next/link";
import { requireAdmin, can } from "@/server/auth";
import { getCurrentSeason } from "@/server/public/seasons";
import { findLevelClusters } from "@/server/admin/tie-breaks";
import { NoAccess } from "@/components/admin/no-access";
import { EmptyState } from "@/components/public/empty-state";
import { TieCard } from "./tie-card";

export const metadata = { title: "Standings — VFA Admin" };

export default async function AdminStandingsPage() {
  const actor = await requireAdmin();
  if (!can(actor, "standings.resolve"))
    return <NoAccess capability="standings.resolve" />;

  const season = await getCurrentSeason();
  if (!season) return <EmptyState>No season is running yet.</EmptyState>;

  const clusters = await findLevelClusters(season.id);
  const undecided = clusters.filter((c) => !c.resolved);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-fg">Standings</h1>
        <p className="max-w-2xl text-sm text-fg-muted">
          Tables rank themselves on points, goal difference, goals scored and
          head-to-head. Only clubs that are still exactly level after all four
          appear here — and a decision is dropped automatically once a result
          separates them, so nothing here outlives its reason.
        </p>
      </div>

      {clusters.length === 0 ? (
        <EmptyState>
          Nothing to decide — every table separates on its own.
        </EmptyState>
      ) : (
        <>
          {undecided.length > 0 ? (
            <p className="rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm text-fg-body">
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
    </div>
  );
}
