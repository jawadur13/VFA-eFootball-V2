import { archiveCanonical } from "@/lib/season-canonical";
import { FloatingBackToTop } from "@/components/ui/back-to-top";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/public/list-skeleton";
import { getSeasonBySlug } from "@/server/public/seasons";
import { getResults } from "@/server/public/matches";
import { listCompetitions } from "@/server/public/competitions";
import { MatchList } from "@/components/public/match-list";
import { Pagination, parsePage } from "@/components/public/pagination";
import { paginate } from "@/lib/news-list";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";
import { SearchNoMatches } from "@/components/ui/no-matches";

const PER_PAGE = 40;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  return {
    title: `Results — ${season?.name ?? "Season"}`,
    alternates: archiveCanonical(season?.status, "/results"),
  };
}

export default async function ArchivedResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; q?: string; competition?: string }>;
}) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  if (!season) notFound();

  return (
    <Suspense fallback={<ListSkeleton />}>
      <ArchivedResultList slug={slug} seasonId={season.id} searchParams={searchParams} />
    </Suspense>
  );
}

async function ArchivedResultList({
  slug,
  seasonId,
  searchParams,
}: {
  slug: string;
  seasonId: string;
  searchParams: Promise<{ page?: string; q?: string; competition?: string }>;
}) {
  const query = await searchParams;

  /*
    The whole season, then filtered, then paged — the order `/results` uses.

    This page used to ask the database for one page at a time, which is
    cheaper and was the reason it had no search: you cannot filter what you
    have not fetched. Season 06 is 209 matches; fetching them to find the two
    a club played is the trade that makes "when did we last beat them"
    answerable from the archive instead of only from the live season.
  */
  const [all, competitions] = await Promise.all([
    getResults(seasonId),
    listCompetitions(seasonId),
  ]);

  const q = (query.q ?? "").trim();
  const matches = all.filter((match) => {
    if (query.competition && match.competitionCode !== query.competition) return false;
    return matchesText([match.homeName, match.awayName], q);
  });

  // Clamped to the last page, as on /results.
  const {
    items: rows,
    page,
    pageCount: pages,
    hasMore,
  } = paginate(matches, parsePage(query.page), PER_PAGE);
  const filtered = Boolean(q || query.competition);

  return (
    <div className="flex flex-col gap-6">
      <FilterBar params={["q", "competition"]} search={<SearchInput placeholder="Search by club" />}>
        <FilterSelect
          param="competition"
          allLabel="All competitions"
          label="Competition"
          options={competitions.map((competition) => ({
            value: competition.code,
            label: competition.name,
          }))}
        />
      </FilterBar>

      {filtered ? (
        <p className="text-small text-fg-subtle">
          {matches.length} of {all.length} matches
        </p>
      ) : null}

      <MatchList
        hideGameweek
        jumpChips
        matches={rows}
        noMatches={
          q && all.length > 0 && matches.length === 0 ? (
            <SearchNoMatches query={q} noun="matches" filtered={Boolean(query.competition)} />
          ) : undefined
        }
        empty={
          query.competition
            ? "No match in this season matches those filters."
            : "No results were recorded."
        }
      />

      <Pagination
        basePath={`/seasons/${slug}/results`}
        page={page}
        pages={pages}
        hasMore={hasMore}
        params={{ q: q || undefined, competition: query.competition }}
      />
      <FloatingBackToTop />
    </div>
  );
}
