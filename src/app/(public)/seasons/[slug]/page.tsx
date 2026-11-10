import { archiveCanonical } from "@/lib/season-canonical";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Trophy, Medal } from "lucide-react";
import { getSeasonBySlug } from "@/server/public/seasons";
import { listSeasonHonours } from "@/server/public/honours";
import { CompetitionsView } from "@/components/public/season/competitions-view";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import { OG_BASE } from "@/lib/og";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  const title = `${season?.name ?? "Season"}`;
  const description = season
    ? `Champions, results and statistics from ${season.name}.`
    : undefined;
  return {
    title,
    description,
    alternates: archiveCanonical(season?.status, ""),
    openGraph: { ...OG_BASE, title, description, type: "website" },
  };
}

export default async function ArchivedSeasonPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  if (!season) notFound();

  const honours = (await listSeasonHonours()).find((s) => s.seasonSlug === slug);

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle font-display text-fg">Honours</h2>
        {honours ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {honours.competitions.map((competition) => (
              <div
                key={competition.competitionId ?? "combined"}
                className="flex flex-col gap-2 rounded-xl bg-bg-elev shadow-e1 p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {competition.competitionSlug ? (
                    <Link
                      href={`/seasons/${slug}/competitions/${competition.competitionSlug}`}
                      className="font-medium text-fg hover:underline"
                    >
                      {competition.competitionName}
                    </Link>
                  ) : (
                    <span className="font-medium text-fg">
                      {competition.competitionName}
                    </span>
                  )}
                  {competition.competitionCode ? (
                    <Badge variant="outline">{competition.competitionCode}</Badge>
                  ) : null}
                </div>
                {competition.champion ? (
                  <p className="flex items-center gap-2 text-fg-body">
                    <Trophy className="size-4 shrink-0 text-gold" aria-hidden="true" />
                    <span className="font-medium">
                      {competition.champion.subjectName}
                    </span>
                  </p>
                ) : null}
                {competition.runnerUp ? (
                  <p className="flex items-center gap-2 text-body text-fg-muted">
                    <Medal className="size-4 shrink-0 text-fg-subtle" />
                    {competition.runnerUp.subjectName}
                  </p>
                ) : null}
                {competition.topScorers.length > 0 ? (
                  <p className="text-body text-fg-muted">
                    <span className="text-fg-subtle">
                      {competition.competitionId ? "Top scorer" : "Golden Boot"}:
                    </span>{" "}
                    {competition.topScorers
                      .map((a) => `${a.subjectName} (${a.value})`)
                      .join(", ")}
                  </p>
                ) : null}
                {competition.topAssisters.length > 0 ? (
                  <p className="text-body text-fg-muted">
                    <span className="text-fg-subtle">Most assists:</span>{" "}
                    {competition.topAssisters
                      .map((a) => `${a.subjectName} (${a.value})`)
                      .join(", ")}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState>
            {season.status === "completed"
              ? "This season was closed without any honours recorded."
              : "Honours are written when the season closes."}
          </EmptyState>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle font-display text-fg">Competitions</h2>
        <CompetitionsView seasonId={season.id} basePath={`/seasons/${slug}`} />
      </section>
    </div>
  );
}
