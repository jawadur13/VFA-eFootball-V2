import { atLeastOne, isNoParam } from "@/lib/static-params";
import { PageContainer } from "@/components/ui/page-container";
import { listCompetitions } from "@/server/public/competitions";
import { notFound, redirect } from "next/navigation";
import { getCurrentSeason, listSeasons } from "@/server/public/seasons";
import { fallbackSeasonSlug } from "@/lib/competition-route";
import { getCompetition } from "@/server/public/competitions";
import { CompetitionView } from "@/components/public/season/competition-view";
import { Breadcrumbs } from "@/components/web-shell/breadcrumbs";
import { OG_BASE } from "@/lib/og";
import { appIcon } from "@/lib/app-icon";
import { findDraw } from "@/features/draw/record";
import { bracketHref, findBracket } from "@/features/bracket/record";

/** The live season's competitions; the archive has its own route. */
export async function generateStaticParams() {
  const season = await getCurrentSeason();
  const rows = season
    ? (await listCompetitions(season.id)).map((c) => ({ slug: c.slug }))
    : [];
  return atLeastOne(rows, "slug");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getCurrentSeason();
  const competition = season ? await getCompetition(season.id, slug) : null;
  const title = `${competition?.name ?? "Competition"}`;
  const description = competition
    ? `Fixtures, results and standings for the ${competition.name}${season ? ` in ${season.name}` : ""}.`
    : undefined;
  return {
    title,
    description,
    icons: { icon: competition ? `/icons/${competition.slug}.png` : appIcon("icon.png") },
    openGraph: { ...OG_BASE, title, description, type: "website" },
  };
}

/** The page that shows how the line-up came about, when there is one. */
function explainerFor(seasonNumber: number, slug: string) {
  if (findDraw(seasonNumber, slug))
    return {
      href: `/competitions/${slug}/draw`,
      title: "Watch the draw",
      text: "The league phase draw, step by step, and every club's six opponents.",
    };
  if (findBracket(seasonNumber, slug))
    return {
      href: bracketHref(slug),
      title: "How the bracket was made",
      text: "The seeding, the byes and every tie, step by step, and each club's road to the Final.",
    };
  return undefined;
}

export default async function CompetitionHubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (isNoParam(slug)) notFound();
  const season = await getCurrentSeason();
  if (!season) {
    // Off-season: send the visitor to the latest played season, whose route
    // 404s for slugs that truly don't exist.
    const target = fallbackSeasonSlug(await listSeasons());
    if (target) redirect(`/seasons/${target}/competitions/${slug}`);
    notFound();
  }
  const competition = await getCompetition(season.id, slug);
  // A season is running and has no such competition: a plain 404.
  if (!competition) notFound();

  return (
    <PageContainer kind="data">
      <>
        <Breadcrumbs
          className="mb-6"
          items={[{ label: "Competitions", href: "/competitions" }, { label: competition.name }]}
        />
        <CompetitionView
          competition={competition}
          seasonName={season.name}
          archived={false}
          explainer={explainerFor(season.number, slug)}
        />
      </>
    </PageContainer>
  );
}
