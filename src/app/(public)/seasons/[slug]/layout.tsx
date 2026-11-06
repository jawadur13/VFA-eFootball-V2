import { atLeastOne } from "@/lib/static-params";
import { listSeasons } from "@/server/public/seasons";
import { notFound } from "next/navigation";
import { getSeasonBySlug, listSwitchableSeasons } from "@/server/public/seasons";
import { Badge } from "@/components/ui/badge";
import { ArchiveNav } from "./archive-nav";
import { SeasonTitle } from "./season-title";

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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <SeasonTitle name={season.name} />
          <Badge variant={season.status === "active" ? "default" : "outline"}>
            {season.status === "active" ? "live" : "archived"}
          </Badge>
        </div>
        <p className="text-fg-muted">
          {season.status === "completed"
            ? `Closed${season.ended_on ? ` on ${season.ended_on}` : ""} — nothing here changes any more.`
            : "This season is still being played; the live pages are the same data."}
        </p>
      </div>

      <ArchiveNav slug={slug} seasons={seasons} />

      {children}
    </div>
  );
}
