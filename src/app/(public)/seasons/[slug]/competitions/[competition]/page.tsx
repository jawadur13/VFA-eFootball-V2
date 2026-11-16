import { archiveCanonical } from "@/lib/season-canonical";
import { notFound } from "next/navigation";
import { getSeasonBySlug } from "@/server/public/seasons";
import { getCompetition } from "@/server/public/competitions";
import { CompetitionView } from "@/components/public/season/competition-view";
import { appIcon } from "@/lib/app-icon";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; competition: string }>;
}) {
  const { slug, competition } = await params;
  const season = await getSeasonBySlug(slug);
  const found = season ? await getCompetition(season.id, competition) : null;
  return {
    title: `${found?.name ?? "Competition"} — ${season?.name ?? "Season"}`,
    icons: { icon: found ? `/icons/${found.slug}.png` : appIcon("icon.png") },
    alternates: archiveCanonical(season?.status, `/competitions/${competition}`),
  };
}

export default async function ArchivedCompetitionPage({
  params,
}: {
  params: Promise<{ slug: string; competition: string }>;
}) {
  const { slug, competition } = await params;
  const season = await getSeasonBySlug(slug);
  if (!season) notFound();

  const found = await getCompetition(season.id, competition);
  if (!found) notFound();

  return (
    <CompetitionView
      competition={found}
      seasonName={season.name}
      archived={season.status === "completed"}
    />
  );
}
