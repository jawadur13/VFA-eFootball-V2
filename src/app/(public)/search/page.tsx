import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { search, type SearchHit, type SearchKind } from "@/server/public/search";
import { Newspaper } from "lucide-react";
import { PlayerAvatar } from "@/components/public/player-avatar";
import { RemoteImage } from "@/components/public/remote-image";
import { TeamCrest } from "@/components/public/team-crest";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, SearchInput } from "@/components/ui/filters";
import { EmptyState } from "@/components/public/empty-state";

export const metadata = {
  title: "Search",
  // Result pages are infinite, thin and different per query: never worth indexing.
  robots: { index: false, follow: false },
};

const GROUPS: { kind: SearchKind; heading: string; all: string; allLabel: string }[] = [
  { kind: "club", heading: "Clubs", all: "/teams", allLabel: "All clubs" },
  { kind: "player", heading: "Players", all: "/stats", allLabel: "Leaderboards" },
  { kind: "manager", heading: "Managers", all: "/teams", allLabel: "All clubs" },
  { kind: "article", heading: "News", all: "/news", allLabel: "All news" },
];

function Hit({ hit }: { hit: SearchHit }) {
  return (
    // `min-w-0`: this is an item in the results grid, and a grid item will not
    // go below its content's width unless it is allowed to — which is what kept
    // the truncated headline below at its full length and took the page sideways.
    <li className="min-w-0">
      <Link
        data-slot="search-hit"
        href={hit.href}
        className="flex min-h-14 items-center gap-3 rounded-xl bg-bg-elev p-3 shadow-e1 transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-ring"
      >
        {/* A club has a crest with an initials fallback, a player or manager a
            face (initials when there is none), an article its cover as a fixed
            16:9 thumbnail or a neutral box of the same size, so rows keep their
            height whether or not a picture exists. */}
        {hit.kind === "club" ? (
          <TeamCrest name={hit.title} logoUrl={hit.image} size={40} />
        ) : hit.kind === "article" ? (
          hit.image ? (
            <RemoteImage
              src={hit.image}
              alt=""
              width={96}
              height={54}
              sizes="96px"
              className="aspect-video w-16 shrink-0 rounded-md object-cover sm:w-20"
            />
          ) : (
            <span
              aria-hidden
              className="flex aspect-video w-16 shrink-0 items-center justify-center rounded-md bg-bg-raised text-fg-subtle sm:w-20"
            >
              <Newspaper className="size-5" />
            </span>
          )
        ) : (
          <PlayerAvatar name={hit.title} photoUrl={hit.image} size={40} />
        )}

        {/*
          `flex-1` as well as `min-w-0`. Permission to shrink is not the same as
          being made to: without it this box sizes to its longest headline, and
          the `truncate` below never engages. A news title took /search 175px
          past the edge of a 390px phone. Same shape as the home page's list.
        */}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body font-medium text-fg">{hit.title}</span>
          {hit.detail ? (
            <span className="truncate text-small text-fg-subtle">{hit.detail}</span>
          ) : null}
        </span>

        {/* The club, as a crest, for a player or manager: its name is already in
            the line above, so the crest is decoration. */}
        {hit.club ? (
          <TeamCrest name={hit.club.name} logoUrl={hit.club.logoUrl} size={28} className="shrink-0" />
        ) : null}
      </Link>
    </li>
  );
}

/**
 * One search across the whole site.
 *
 * A page rather than a dropdown, and the dropdown in the header submits to it.
 * Results that vanish when you look away are hard to use on a phone and
 * impossible to share; this way a search is an address.
 */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim();
  const { hits, truncated } = await search(q);

  const groups = GROUPS.map((group) => ({
    ...group,
    hits: hits.filter((hit) => hit.kind === group.kind),
  })).filter((group) => group.hits.length > 0);

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Search"
          description={
            q
              ? `${hits.length} result${hits.length === 1 ? "" : "s"} for “${q}”.`
              : "Clubs, players, managers and news — all at once."
          }
        />

        <FilterBar params={["q"]} search={<SearchInput placeholder="Search the site" className="sm:w-96" />} />

        {q.length === 0 ? (
          <EmptyState>Type a name to search.</EmptyState>
        ) : q.length < 2 ? (
          <EmptyState>
            A single letter matches almost everything — try two or more.
          </EmptyState>
        ) : groups.length === 0 ? (
          <EmptyState>
            Nothing matches “{q}”. Check the spelling, or try part of a name.
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-8">
            {groups.map((group) => (
              <section key={group.kind} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-subtitle font-display text-fg">{group.heading}</h2>
                  <Link
                    href={group.all}
                    className="inline-flex min-h-9 items-center text-small text-accent-blue hover:underline pointer-coarse:min-h-11"
                  >
                    {group.allLabel} →
                  </Link>
                </div>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {group.hits.map((hit) => (
                    <Hit key={`${hit.kind}-${hit.id}`} hit={hit} />
                  ))}
                </ul>
              </section>
            ))}

            {truncated ? (
              <p className="text-small text-fg-subtle">
                Showing the first five of each kind. Narrow the search, or open a full list
                above.
              </p>
            ) : null}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
