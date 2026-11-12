import { archiveCanonical } from "@/lib/season-canonical";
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
  return {
    title: `Standings — ${season?.name ?? "Season"}`,
    alternates: archiveCanonical(season?.status, "/standings"),
  };
}

export default async function ArchivedStandingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; competition?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const season = await getSeasonBySlug(slug);
  if (!season) notFound();

  return (
    // As tall as the loading screen (web:min-h-dvh), so the footer does not jump when the tables stream in.
    <div className="flex flex-col gap-8 web:min-h-dvh">
      <StandingsView seasonId={season.id} basePath={`/seasons/${slug}`} params={query} />
    </div>
  );
}
