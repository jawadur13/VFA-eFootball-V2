import Link from "next/link";
import { getManagerContext, getManagerOverview } from "@/server/manager";
import { MatchCard } from "@/components/public/match-card";
import { TeamCrest } from "@/components/public/team-crest";
import { EmptyState } from "@/components/public/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Dashboard — VFA Manager" };

export default async function DashboardPage() {
  const { managerName, team } = await getManagerContext();

  if (!team) {
    return (
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold text-fg">
          Welcome, {managerName}
        </h1>
        <p className="text-fg-muted">
          You do not have a club assigned yet. An admin will link your account to
          one shortly.
        </p>
      </div>
    );
  }

  const { season, standing, fixtures, results, squadSize } =
    await getManagerOverview(team.id);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-4">
        <TeamCrest name={team.name} logoUrl={team.logoUrl} size={56} />
        <div>
          <h1 className="font-display text-2xl font-bold text-fg">{team.name}</h1>
          <p className="text-body text-fg-muted">
            {managerName}
            {season ? ` · ${season.name}` : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body font-medium text-fg-muted">
              League position
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="tnum font-display text-3xl font-bold text-fg">
              {standing?.rank ?? "—"}
            </span>
            {standing ? (
              <p className="text-small text-fg-subtle">
                {standing.points} pts from {standing.played} played
              </p>
            ) : (
              <p className="text-small text-fg-subtle">No table yet</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body font-medium text-fg-muted">Squad</CardTitle>
          </CardHeader>
          <CardContent className="flex items-baseline justify-between">
            <span className="tnum font-display text-3xl font-bold text-fg">
              {squadSize}
            </span>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/squad">View</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body font-medium text-fg-muted">
              Club branding
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-baseline justify-between">
            <span className="text-body text-fg-body">
              {team.bio ? "Bio set" : "No bio yet"}
            </span>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/team">Edit</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-bold text-fg">Next up</h2>
        {fixtures.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {fixtures.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        ) : (
          <EmptyState>No fixtures scheduled for your club yet.</EmptyState>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-bold text-fg">Recent results</h2>
        {results.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {results.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        ) : (
          <EmptyState>No results yet.</EmptyState>
        )}
      </section>
    </div>
  );
}
