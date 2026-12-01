import Image from "next/image";
import { notFound } from "next/navigation";
import { atLeastOne, isNoParam } from "@/lib/static-params";
import { PageContainer } from "@/components/ui/page-container";
import { EntityHeader } from "@/components/ui/page-header";
import { Breadcrumbs } from "@/components/web-shell/breadcrumbs";
import { getCurrentSeason } from "@/server/public/seasons";
import { listTeams } from "@/server/public/teams";
import { COMPETITION_META } from "@/lib/competitions";
import { OG_BASE } from "@/lib/og";
import { DRAWS, findDraw, toPublicDraw } from "@/features/draw/record";
import { DrawShow } from "@/features/draw/components/DrawShow";
import type { DrawTeams } from "@/features/draw/components/types";

/*
  The record of a competition's draw, replayed (src/features/draw). Only a
  competition of the live season with a recorded draw has one; every other slug
  is a 404.
*/

export async function generateStaticParams() {
  const slugs = [...new Set(DRAWS.map((d) => d.competition.slug))];
  return atLeastOne(slugs.map((slug) => ({ slug })), "slug");
}

async function currentDraw(slug: string) {
  if (isNoParam(slug)) return null;
  const season = await getCurrentSeason();
  return season ? findDraw(season.number, slug) : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = await currentDraw(slug);
  if (!record) return { title: "Draw" };
  const title = `${record.competition.name} draw · ${record.season.name}`;
  const description = `Watch the ${record.title} for the ${record.competition.name} ${record.stage}, step by step, and see every club's six opponents.`;
  return {
    title,
    description,
    openGraph: { ...OG_BASE, title, description, type: "website" },
  };
}

/** "1 Dec 2026, 4:04 pm" in league time (Dhaka). */
function formatDrawnAt(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export default async function DrawPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = await currentDraw(slug);
  if (!record) notFound();
  // Only the clubs and the result reach the browser; how the draw was balanced stays here.
  const draw = toPublicDraw(record);

  const all = await listTeams();
  const teams: DrawTeams = Object.fromEntries(
    draw.clubs.map((c) => {
      const t = all.find((x) => x.id === c.id);
      return [c.id, { shortName: t?.shortName ?? c.name, logoUrl: t?.logoUrl ?? null, slug: t?.slug ?? c.slug }];
    }),
  );
  const meta = COMPETITION_META[draw.competition.code as keyof typeof COMPETITION_META];

  return (
    <PageContainer kind="data">
      <Breadcrumbs
        className="mb-6"
        items={[
          { label: "Competitions", href: "/competitions" },
          { label: record.competition.name, href: `/competitions/${record.competition.slug}` },
          { label: "Draw" },
        ]}
      />
      <div className="flex flex-col gap-6">
        <EntityHeader
          accent={meta?.accentVar}
          media={meta ? <Image src={meta.logo} alt="" width={72} height={72} /> : null}
          title={record.title}
          meta={
            <>
              <span>{record.competition.name}</span>
              <span className="text-fg-subtle">
                {record.season.name} · {record.stage}
              </span>
            </>
          }
        />
        <DrawShow draw={draw} teams={teams} drawnAtLabel={`${formatDrawnAt(draw.drawnAt)} (BD time)`} />
      </div>
    </PageContainer>
  );
}
