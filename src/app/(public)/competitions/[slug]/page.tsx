import { notFound } from "next/navigation";
import { getCurrentSeason } from "@/server/public/seasons";
import { getCompetition } from "@/server/public/competitions";
import { CompetitionView } from "@/components/public/season/competition-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getCurrentSeason();
  const competition = season ? await getCompetition(season.id, slug) : null;
  return {
    title: `${competition?.name ?? "Competition"} — VFA`,
    icons: { icon: competition ? `/icons/${competition.slug}.png` : "/icon.png" },
  };
}

export default async function CompetitionHubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getCurrentSeason();
  if (!season) notFound();

  const competition = await getCompetition(season.id, slug);
  if (!competition) notFound();

  return (
    <CompetitionView
      competition={competition}
      seasonName={season.name}
      archived={false}
    />
  );
}
