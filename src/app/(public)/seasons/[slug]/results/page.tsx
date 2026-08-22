import { notFound } from "next/navigation";
import { getSeasonBySlug } from "@/server/public/seasons";
import { getResults } from "@/server/public/matches";
import { MatchList } from "@/components/public/match-list";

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
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  if (!season) notFound();

  const results = await getResults(season.id);
  return <MatchList matches={results} empty="No results were recorded." />;
}
