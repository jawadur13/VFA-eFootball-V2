import { atLeastOne } from "@/lib/static-params";
import { listSeasons } from "@/server/public/seasons";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { listCompetitions } from "@/server/public/competitions";
import { Breadcrumbs } from "@/components/web-shell/breadcrumbs";
import { SeasonBreadcrumbs } from "@/components/web-shell/season-breadcrumbs";
import { getSeasonBySlug, listSwitchableSeasons } from "@/server/public/seasons";
import { formatDate } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import { PageContainer } from "@/components/ui/page-container";
import { ArchiveNav, ArchiveSwitcher } from "./archive-nav";
import { SeasonTitle } from "./season-title";
import { SeasonPartnerLine } from "@/components/sponsor/partner";
import { seasonPartnerShown } from "@/lib/sponsor";

export async function generateStaticParams() {
  return atLeastOne(
    (await listSeasons())
      .filter((season) => season.status !== "upcoming")
      .map((season) => ({ slug: season.slug })),
    "slug",
  );
}

/**
 * The archive shell (D15).
 *
 * A closed season is finished history, so this says so once at the top rather
 * than repeating "archived" on every table below.
 */
export default async function ArchivedSeasonLayout({
  children,
  params,
}: LayoutProps<"/seasons/[slug]">) {
  const { slug } = await params;
  const [season, seasons] = await Promise.all([
    getSeasonBySlug(slug),
    listSwitchableSeasons(),
  ]);
  if (!season) notFound();
  const competitions = (await listCompetitions(season.id)).map((c) => ({ slug: c.slug, name: c.name }));
  const crumbSeason = { slug: season.slug, name: season.name };

  return (
    <PageContainer kind="data" className="flex flex-col gap-6">
      {/* The subpage comes from the URL; until it is read, the trail ends at the season. */}
      <Suspense fallback={<Breadcrumbs items={[{ label: "Seasons", href: "/seasons" }, { label: season.name }]} />}>
        <SeasonBreadcrumbs season={crumbSeason} competitions={competitions} />
      </Suspense>
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <SeasonTitle name={season.name} />
          <Badge variant={season.status === "active" ? "default" : "outline"}>
            {season.status === "active" ? "live" : "archived"}
          </Badge>
          {/* In the title row, not a row of its own; hidden by the switcher itself when there is only one season. */}
          {seasons.length > 1 ? (
            <div className="ml-auto w-full min-w-0 sm:w-auto">
              <ArchiveSwitcher slug={slug} seasons={seasons} />
            </div>
          ) : null}
        </div>
        {/* Running or upcoming sponsored season only — never an archive (lib/sponsor.ts). */}
        {seasonPartnerShown(season) ? <SeasonPartnerLine n={season.number} /> : null}
        <p className="text-fg-muted">
          {season.status === "completed"
            ? `Closed${season.ended_on ? ` on ${formatDate(season.ended_on)}` : ""} — nothing here changes any more.`
            : "This season is still being played; the live pages are the same data."}
        </p>
      </div>

      <ArchiveNav slug={slug} />

      {children}
    </PageContainer>
  );
}
