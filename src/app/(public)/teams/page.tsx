import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { listTeams } from "@/server/public/teams";
import { ClubBadge } from "@/components/public/team-crest";
import { EmptyState } from "@/components/public/empty-state";
import { ChevronRight } from "lucide-react";
import type { TeamSummary } from "@/server/public/teams";
import { PageHeader } from "@/components/ui/page-header";
import {
  FilterBar,
  FilterSelect,
  SearchInput,
  SortSelect,
} from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";
import { SearchNoMatches } from "@/components/ui/no-matches";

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

  const active = teams.filter((team) => !team.retired);
  const former = teams.filter((team) => team.retired);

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

        {teams.length === 0 && q && all.length > 0 ? (
          <SearchNoMatches query={q} noun="clubs" filtered={Boolean(params.status)} />
        ) : teams.length === 0 ? (
          <EmptyState>
            {params.status ? (
              "No club matches those filters."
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
          <>
            {active.length > 0 ? (
              <ul className={CREST_GRID} aria-label="Active clubs">
                {active.map((team) => (
                  <li key={team.id}>
                    <TeamTile team={team} />
                  </li>
                ))}
              </ul>
            ) : null}

            {former.length > 0 ? (
              <details
                className="group flex flex-col gap-4"
                // Opened when there is nothing else to look at.
                open={active.length === 0 || params.status === "retired" || undefined}
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg text-subtitle font-display text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                  <ChevronRight
                    aria-hidden="true"
                    className="size-5 text-fg-subtle transition-transform group-open:rotate-90 motion-reduce:transition-none"
                  />
                  Former clubs
                  <span className="text-body font-normal text-fg-subtle">({former.length})</span>
                </summary>
                <ul className={CREST_GRID} aria-label="Former clubs">
                  {former.map((team) => (
                    <li key={team.id}>
                      <TeamTile team={team} />
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </>
        )}
      </div>
    </PageContainer>
  );
}

/** 2 across on a phone, 3-4 on a tablet, 6 from `xl`. */
const CREST_GRID =
  "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6";

/** One club: the crest large, the name, and who runs it. The whole tile is the link. */
function TeamTile({ team }: { team: TeamSummary }) {
  return (
    <Link
      data-slot="team-card"
      href={`/teams/${team.slug}`}
      className="flex h-full min-h-44 flex-col items-center justify-center gap-2 rounded-xl bg-bg-elev p-4 text-center shadow-e1 transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
    >
      <ClubBadge name={team.name} logoUrl={team.logoUrl} size={64} />
      <span className="line-clamp-2 font-medium text-fg">{team.name}</span>
      <span className="line-clamp-1 text-small text-fg-muted">
        {team.managerName ?? "No manager assigned"}
      </span>
    </Link>
  );
}
