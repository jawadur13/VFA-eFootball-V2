import Link from "next/link";
import { listTeams } from "@/server/public/teams";
import { TeamCrest } from "@/components/public/team-crest";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Teams — VFA" };

export default async function TeamsPage() {
  const teams = await listTeams();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Teams</h1>
        <p className="text-fg-muted">Every club in the association.</p>
      </div>

      {teams.length === 0 ? (
        <EmptyState>No clubs registered yet.</EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => (
            <Link
              key={team.id}
              href={`/teams/${team.slug}`}
              className="flex items-center gap-3 rounded-lg border border-border bg-bg-elev p-4 transition-colors hover:bg-bg-hover"
            >
              <TeamCrest name={team.name} logoUrl={team.logoUrl} size={44} />
              <div className="flex min-w-0 flex-col">
                <span className="flex items-center gap-2 font-medium text-fg">
                  <span className="truncate">{team.name}</span>
                  {team.retired ? (
                    <Badge variant="outline" className="shrink-0">
                      Retired
                    </Badge>
                  ) : null}
                </span>
                <span className="truncate text-sm text-fg-muted">
                  {team.managerName ?? "No manager assigned"}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
