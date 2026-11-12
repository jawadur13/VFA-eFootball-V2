import { archiveCanonical } from "@/lib/season-canonical";
import { notFound } from "next/navigation";
import { getSeasonBySlug } from "@/server/public/seasons";
import { StatsView } from "@/components/public/season/stats-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  return {
    title: `Stats — ${season?.name ?? "Season"}`,
    alternates: archiveCanonical(season?.status, "/stats"),
  };
}

export default async function ArchivedStatsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ competition?: string; metric?: string; team?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const season = await getSeasonBySlug(slug);
  if (!season) notFound();

  return (
    <div className="flex flex-col gap-6">
      <StatsView seasonId={season.id} memoryId={`stats:${slug}`} params={query} />
    </div>
  );
}
