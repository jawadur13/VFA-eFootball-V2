import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { atLeastOne, isNoParam } from "@/lib/static-params";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { EntityHeader } from "@/components/ui/page-header";
import { Breadcrumbs } from "@/components/web-shell/breadcrumbs";
import { getCurrentSeason } from "@/server/public/seasons";
import { listTeams } from "@/server/public/teams";
import { COMPETITION_META } from "@/lib/competitions";
import { OG_BASE } from "@/lib/og";
import { BRACKETS, findBracket } from "@/features/bracket/record";
import { BracketPlayer } from "@/features/bracket/components/BracketPlayer";
import { BracketRules } from "@/features/bracket/components/BracketRules";
import { ClubPaths } from "@/features/bracket/components/ClubPaths";
import type { ClubView } from "@/features/bracket/components/types";

/*
  How a seeded cup's line-up came about (src/features/bracket), step by step.
  The results live on the competition's own page; this one explains the bracket
  and does not change as matches are played. Only a competition of the live
  season with a recorded bracket has one; every other slug is a 404.
*/

export async function generateStaticParams() {
  const slugs = [...new Set(BRACKETS.map((b) => b.competition.slug))];
  return atLeastOne(slugs.map((slug) => ({ slug })), "slug");
}

async function currentBracket(slug: string) {
  if (isNoParam(slug)) return null;
  const season = await getCurrentSeason();
  return season ? findBracket(season.number, slug) : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = await currentBracket(slug);
  if (!record) return { title: "Bracket" };
  const title = `${record.competition.name} bracket · ${record.season.name}`;
  const description = `How the ${record.competition.name} line-up was made, step by step: the seeding, the byes, every tie, and each club's road to the Final.`;
  return {
    title,
    description,
    openGraph: { ...OG_BASE, title, description, type: "website" },
  };
}

export default async function BracketPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = await currentBracket(slug);
  if (!record) notFound();

  const teams = await listTeams();
  const clubs: ClubView[] = record.clubs.map((club) => {
    const team = teams.find((t) => t.id === club.id);
    return {
      ...club,
      slug: team?.slug ?? club.slug,
      shortName: team?.shortName ?? club.name,
      logoUrl: team?.logoUrl ?? null,
    };
  });
  const meta = COMPETITION_META[record.competition.code as keyof typeof COMPETITION_META];
  const hub = `/competitions/${record.competition.slug}`;

  return (
    <PageContainer kind="data">
      <Breadcrumbs
        className="mb-6"
        items={[
          { label: "Competitions", href: "/competitions" },
          { label: record.competition.name, href: hub },
          { label: "Bracket" },
        ]}
      />
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-6">
          <EntityHeader
            accent={meta.accentVar}
            media={<Image src={meta.logo} alt="" width={72} height={72} />}
            title="How the bracket was made"
            meta={
              <>
                <span>{record.competition.name}</span>
                <span className="text-fg-subtle">{record.season.name}</span>
              </>
            }
          />
          <BracketPlayer record={record} clubs={clubs} />
        </div>
        <BracketRules record={record} />
        <ClubPaths clubs={clubs} seededBy={record.seededBy.season} />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-bg-elev p-5 shadow-e1">
          <p className="text-body text-fg-muted">Results and the live bracket are on the {record.competition.name} page.</p>
          <Button asChild variant="outline" className="min-h-11">
            <Link href={hub}>Open the live bracket</Link>
          </Button>
        </div>
      </div>
    </PageContainer>
  );
}
