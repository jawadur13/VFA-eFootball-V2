import { notFound } from "next/navigation";
import { getSeasonBySlug } from "@/server/public/seasons";
import { StandingsView } from "@/components/public/season/standings-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  return { title: `Standings — ${season?.name ?? "Season"} — VFA` };
}

export default async function ArchivedStandingsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  if (!season) notFound();

  return (
    <div className="flex flex-col gap-8">
      <StandingsView seasonId={season.id} basePath={`/seasons/${slug}`} />
    </div>
  );
}
