import Link from "next/link";
import { RememberFilters } from "@/components/ui/remember-filters";
import { FloatingBackToTop } from "@/components/ui/back-to-top";
import { PageContainer } from "@/components/ui/page-container";
import { listNews } from "@/server/public/content";
import { EmptyState } from "@/components/public/empty-state";
import { NewsCard } from "@/components/public/news-card";
import { Pagination, parsePage } from "@/components/public/pagination";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, SearchInput } from "@/components/ui/filters";
import { carryParams } from "@/lib/list-params";
import { filterNews, paginate, parseYear, yearOptions } from "@/lib/news-list";
import { YearChips } from "./year-chips";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "News" };

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; year?: string; page?: string }>;
}) {
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const all = await listNews();

  const years = yearOptions(all);
  const year = parseYear(params.year, years);

  const matching = filterNews(all, { q, year });
  const { items, page, pageCount, hasMore } = paginate(matching, parsePage(params.page));
  const filtered = Boolean(q || year);

  // Only the first page has a lead: from page 2 on, every story is a row.
  const lead = page === 1 ? items[0] : undefined;
  const rows = lead ? items.slice(1) : items;

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="News"
          description={
            filtered
              ? `${matching.length} of ${all.length} articles.`
              : "Announcements and reports from the VFA."
          }
        />

        <div className="flex flex-col gap-3">
          <FilterBar params={["q"]} search={<SearchInput placeholder="Search news" />} />
          {years.length > 1 ? <YearChips years={years} current={year} /> : null}
        </div>

        {/* Hidden while a remembered year is being put back (RememberFilters). */}
        <div data-filter-results="" className="flex flex-col gap-4">
          <RememberFilters id="news" keys={["year"]} />
          {matching.length === 0 && q && all.length > 0 ? (
            <SearchNoMatches query={q} noun="articles" filtered={Boolean(year)} />
          ) : matching.length === 0 ? (
            <EmptyState>
              {/* Only the year can be on here: a search with no articles to search falls through. */}
              {year ? (
                "No article in that year."
              ) : (
                <>
                  No articles published yet.{" "}
                  <Link href="/results" className="text-accent-blue hover:underline">
                    The latest results
                  </Link>{" "}
                  are the story for now.
                </>
              )}
            </EmptyState>
          ) : (
            <div className="flex flex-col gap-4">
              {lead ? <NewsCard article={lead} variant="featured" priority /> : null}
              {rows.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
                  {rows.map((article) => (
                    <NewsCard key={article.id} article={article} variant="row" />
                  ))}
                </div>
              ) : null}
              <Pagination
                basePath="/news"
                page={page}
                hasMore={hasMore}
                pages={pageCount}
                params={carryParams(params, ["q", "year"])}
                className="pt-2"
              />
            </div>
          )}
        </div>
      </div>
      <FloatingBackToTop />
    </PageContainer>
  );
}
