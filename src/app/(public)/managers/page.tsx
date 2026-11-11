import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { listManagers } from "@/server/public/teams";
import { TeamCrest } from "@/components/public/team-crest";
import { ProfilePhoto } from "@/components/public/profile-photo";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, SearchInput, SortSelect } from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";
import { initialsOf } from "@/components/public/player-avatar.logic";
import { OG_BASE, DEFAULT_OG_IMAGE } from "@/lib/og";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = {
  title: "Managers",
  description: "Every manager in the association, and the club they run.",
  openGraph: {
    ...OG_BASE,
    title: "Managers — VFA",
    description: "Every manager in the association, and the club they run.",
    images: [DEFAULT_OG_IMAGE],
  },
};

/**
 * The manager directory.
 *
 * `/managers/<id>` has existed since the profiles went in, and nothing led to
 * it: the only way to a manager was through their club's page, or by already
 * knowing the name and typing it into search. Twelve people who have each
 * filled in a photo, a bio and their socials, and no page that showed they
 * existed.
 *
 * No paging. Twelve rows, and it will be fifteen or twenty — a page of that
 * length is read, not navigated.
 */
export default async function ManagersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string }>;
}) {
  const params = await searchParams;
  const all = await listManagers();

  const q = (params.q ?? "").trim();
  const managers = all
    .filter((manager) =>
      // The club counts as part of the manager here, the same way the manager
      // counts as part of the club on `/teams`.
      matchesText([manager.name, manager.nickname, manager.clubName], q),
    )
    .sort((a, b) =>
      params.sort === "club"
        ? // A manager with no club sorts last rather than under "z".
          (a.clubName ?? "￿").localeCompare(b.clubName ?? "￿")
        : a.name.localeCompare(b.name),
    );

  const filtered = Boolean(q);

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Managers"
          description={
            filtered
              ? `${managers.length} of ${all.length} managers.`
              : "Everyone who runs a club, and the club they run."
          }
        />

        <FilterBar params={["q", "sort"]} search={<SearchInput placeholder="Search managers or clubs" />}>
          <SortSelect
            options={[
              { value: "name", label: "By name" },
              { value: "club", label: "By club" },
            ]}
          />
        </FilterBar>

        {managers.length === 0 && q && all.length > 0 ? (
          <SearchNoMatches query={q} noun="managers" />
        ) : managers.length === 0 ? (
          <EmptyState>No managers yet. They appear here as clubs are given one.</EmptyState>
        ) : (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {managers.map((manager) => (
              <li key={manager.id}>
              <Link
                data-slot="manager-card"
                href={`/managers/${manager.id}`}
                className="flex min-h-14 items-center gap-3 rounded-xl bg-bg-elev p-3 pr-4 shadow-e1 transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <ProfilePhoto
                  src={manager.photoUrl}
                  fallback={initialsOf(manager.name)}
                  size={44}
                />
                <div className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-2 font-medium text-fg">
                    <span className="truncate">{manager.name}</span>
                    {manager.retired ? (
                      <Badge variant="outline" className="shrink-0">
                        Retired
                      </Badge>
                    ) : null}
                  </span>
                  {manager.clubName ? (
                    <span className="flex min-w-0 items-center gap-1.5 text-body text-fg-muted">
                      <TeamCrest
                        name={manager.clubName}
                        logoUrl={manager.clubLogo}
                        size={18}
                      />
                      <span className="truncate">{manager.clubName}</span>
                    </span>
                  ) : (
                    <span className="text-body text-fg-subtle">No club</span>
                  )}
                </div>
              </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageContainer>
  );
}
