import { getCurrentSeason } from "@/server/public/seasons";
import { listGameweeks } from "@/server/public/gameweeks";
import { getGameweekMatches } from "@/server/public/matches";
import { MatchCard } from "@/components/public/match-card";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Gameweeks — VFA" };

export default async function SchedulePage() {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  const [gameweeks, matches] = await Promise.all([
    listGameweeks(season.id),
    getGameweekMatches(season.id),
  ]);

  const byGameweek = new Map<number, typeof matches>();
  for (const match of matches) {
    if (match.gameweekNumber === null) continue;
    const list = byGameweek.get(match.gameweekNumber) ?? [];
    list.push(match);
    byGameweek.set(match.gameweekNumber, list);
  }

  const formatDeadline = (iso: string) =>
    new Date(iso).toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Gameweeks"
        description={
          <>
            {season.name} — every competition on one calendar, with each Gameweek&apos;s
            submission deadline.
          </>
        }
      />

      {gameweeks.length === 0 ? (
        <EmptyState>No Gameweeks scheduled yet.</EmptyState>
      ) : (
        <div className="flex flex-col gap-8">
          {gameweeks.map((gw) => {
            const list = byGameweek.get(gw.number) ?? [];
            return (
              <section key={gw.id} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-fg">
                    Gameweek {gw.number}
                    {gw.name ? (
                      <span className="font-normal text-fg-muted"> — {gw.name}</span>
                    ) : null}
                  </h2>
                  {gw.is_current ? <Badge>Current</Badge> : null}
                  <Badge variant={gw.status === "completed" ? "secondary" : "outline"}>
                    {gw.status === "completed" ? "Completed" : "Active"}
                  </Badge>
                  <span className="text-body text-fg-subtle">
                    Deadline {formatDeadline(gw.deadline)}
                  </span>
                </div>
                {list.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {list.map((m) => (
                      <MatchCard key={m.id} match={m} />
                    ))}
                  </div>
                ) : (
                  <p className="text-body text-fg-subtle">
                    No matches assigned to this Gameweek yet.
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
