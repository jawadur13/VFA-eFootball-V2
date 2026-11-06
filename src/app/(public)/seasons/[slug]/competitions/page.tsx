import { archiveCanonical } from "@/lib/season-canonical";
import { notFound } from "next/navigation";
import { getSeasonBySlug } from "@/server/public/seasons";
import { CompetitionsView } from "@/components/public/season/competitions-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  return {
    title: `Competitions — ${season?.name ?? "Season"} — VFA`,
    alternates: archiveCanonical(season?.status, "/competitions"),
  };
}

export default async function ArchivedCompetitionsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  if (!season) notFound();

  return <CompetitionsView seasonId={season.id} basePath={`/seasons/${slug}`} />;
}
