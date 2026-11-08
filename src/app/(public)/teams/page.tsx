import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { listTeams } from "@/server/public/teams";
import { TeamCrest } from "@/components/public/team-crest";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import {
  FilterBar,
  FilterSelect,
  SearchInput,
  SortSelect,
} from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";

export const metadata = { title: "Teams" };

export default async function TeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; sort?: string }>;
}) {
  const params = await searchParams;
  const all = await listTeams();

  const q = (params.q ?? "").trim();
  const teams = all
    .filter((team) => {
      if (params.status === "active" && team.retired) return false;
      if (params.status === "retired" && !team.retired) return false;
      // The manager counts as part of the club here: people look up a club
      // by whoever runs it about as often as by its name.
      return matchesText([team.name, team.shortName, team.managerName], q);
    })
    .sort((a, b) =>
      params.sort === "manager"
        ? (a.managerName ?? "zzz").localeCompare(b.managerName ?? "zzz")
        : a.name.localeCompare(b.name),
    );

  const filtered = Boolean(q || params.status);

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Teams"
          description={
            filtered
              ? `${teams.length} of ${all.length} clubs.`
              : "Every club in the association."
          }
        />

        <FilterBar params={["q", "status", "sort"]} search={<SearchInput placeholder="Search clubs or managers" />}>
          <FilterSelect
            param="status"
            allLabel="Active and inactive"
            label="Status"
            options={[
              { value: "active", label: "Active only" },
              { value: "retired", label: "Inactive only" },
            ]}
          />
          <SortSelect
            options={[
              { value: "name", label: "By club name" },
              { value: "manager", label: "By manager" },
            ]}
          />
        </FilterBar>

        {teams.length === 0 ? (
          <EmptyState>
            {filtered ? (
              "No club matches that. Try a shorter search, or clear the filters."
            ) : (
              <>
                No clubs registered yet. They appear here as the season is set up —{" "}
                <Link href="/rules" className="text-accent-blue hover:underline">
                  the rulebook
                </Link>{" "}
                explains how a club joins.
              </>
            )}
          </EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((team) => (
              <Link
                key={team.id}
                data-slot="team-card"
                href={`/teams/${team.slug}`}
                className="flex items-center gap-3 rounded-xl bg-bg-elev p-4 shadow-e1 transition-colors hover:bg-bg-hover"
              >
                <TeamCrest name={team.name} logoUrl={team.logoUrl} size={44} />
                <div className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-2 font-medium text-fg">
                    <span className="truncate">{team.name}</span>
                    {team.retired ? (
                      <Badge variant="outline" className="shrink-0">
                        Inactive
                      </Badge>
                    ) : null}
                  </span>
                  <span className="truncate text-body text-fg-muted">
                    {team.managerName ?? "No manager assigned"}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
