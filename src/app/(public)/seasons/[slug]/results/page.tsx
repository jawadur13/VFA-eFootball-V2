import { notFound } from "next/navigation";
import { getSeasonBySlug } from "@/server/public/seasons";
import { getResults } from "@/server/public/matches";
import { MatchList } from "@/components/public/match-list";
import { Pagination, parsePage } from "@/components/public/pagination";

const PER_PAGE = 40;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  return { title: `Results — ${season?.name ?? "Season"} — VFA` };
}

export default async function ArchivedResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const season = await getSeasonBySlug(slug);
  if (!season) notFound();

  const page = parsePage(query.page);
  const rows = await getResults(season.id, PER_PAGE + 1, (page - 1) * PER_PAGE);

  return (
    <div className="flex flex-col gap-6">
      <MatchList matches={rows.slice(0, PER_PAGE)} empty="No results were recorded." />
      <Pagination
        basePath={`/seasons/${slug}/results`}
        page={page}
        hasMore={rows.length > PER_PAGE}
      />
    </div>
  );
}
