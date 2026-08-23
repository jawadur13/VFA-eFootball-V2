import Image from "next/image";
import { RemoteImage } from "@/components/public/remote-image";
import Link from "next/link";
import { getCurrentSeason } from "@/server/public/seasons";
import { listCompetitions } from "@/server/public/competitions";
import { getCurrentGameweek } from "@/server/public/gameweeks";
import { getFixtures, getResults } from "@/server/public/matches";
import { getCompetitionTables } from "@/server/public/standings";
import { listNews } from "@/server/public/content";
import { MatchCard } from "@/components/public/match-card";
import { StandingsTable } from "@/components/public/standings-table";
import { EmptyState } from "@/components/public/empty-state";
import { COMPETITION_META } from "@/lib/competitions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function Home() {
  const season = await getCurrentSeason();

  if (!season) {
    return (
      <EmptyState>
        The season is being set up. Competition data will appear here shortly.
      </EmptyState>
    );
  }

  const [competitions, gameweek, fixtures, results, news] = await Promise.all([
    listCompetitions(season.id),
    getCurrentGameweek(season.id),
    getFixtures(season.id, 4),
    getResults(season.id, 4),
    listNews(3),
  ]);

  // League snapshot: the top of the Premier League table.
  const vpl = competitions.find((c) => c.code === "VPL");
  const vplTables = vpl ? await getCompetitionTables(vpl.id) : [];
  const vplTop = vplTables[0]?.rows.slice(0, 5) ?? [];

  const formatDeadline = (iso: string) =>
    new Date(iso).toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    });

  return (
    <div className="flex flex-col gap-10">
      {/*
        A band rather than a splash screen. The old hero spent the whole first
        screen on a logo and a sentence describing what the nav above it
        already says, and pushed the actual football below the fold.
      */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-primary-2)] px-5 py-6 shadow-e2 sm:px-8">
        <div className="flex items-center gap-4">
          <Image src="/logos/VFA_logo.webp" alt="VFA" width={56} height={56} priority />
          <div className="flex flex-col gap-1">
            <h1 className="text-title font-display text-fg sm:text-display">
              Virtual Football Alliance
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{season.name}</Badge>
              {gameweek ? (
                <span className="text-small text-fg-muted">
                  Deadline {formatDeadline(gameweek.deadline)}
                </span>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/standings">Standings</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/competitions">Competitions</Link>
          </Button>
        </div>
      </section>

      {/* What is happening now — the reason most people open the site. */}
      {fixtures.length > 0 || results.length > 0 ? (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-title font-display text-fg">
                {gameweek ? (gameweek.name ?? `Gameweek ${gameweek.number}`) : "Matches"}
              </h2>
              {gameweek ? (
                <p className="text-small text-fg-muted">
                  Deadline {formatDeadline(gameweek.deadline)}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-4">
              <Link
                href="/results"
                className="text-body text-accent-blue hover:underline"
              >
                All results →
              </Link>
              <Link
                href="/fixtures"
                className="text-body text-accent-blue hover:underline"
              >
                All fixtures →
              </Link>
              <Link
                href="/schedule"
                className="text-body text-accent-blue hover:underline"
              >
                Schedule →
              </Link>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-3">
              <h3 className="text-small font-medium tracking-wide text-fg-subtle uppercase">
                Latest results
              </h3>
              {results.length > 0 ? (
                results.map((match) => <MatchCard key={match.id} match={match} />)
              ) : (
                <EmptyState>No results yet.</EmptyState>
              )}
            </div>
            <div className="flex flex-col gap-3">
              <h3 className="text-small font-medium tracking-wide text-fg-subtle uppercase">
                Next up
              </h3>
              {fixtures.length > 0 ? (
                fixtures.map((match) => <MatchCard key={match.id} match={match} />)
              ) : (
                <EmptyState>No fixtures published.</EmptyState>
              )}
            </div>
          </div>
        </section>
      ) : null}

      {/* Competition tiles */}
      {competitions.length > 0 ? (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {competitions.map((competition) => {
            const meta = COMPETITION_META[competition.code];
            return (
              <Link
                key={competition.id}
                href={`/competitions/${competition.slug}`}
                className="flex flex-col items-center gap-3 rounded-xl bg-bg-elev shadow-e1 p-5 text-center transition-colors hover:bg-bg-hover"
              >
                <Image src={meta.logo} alt="" width={56} height={56} />
                <span
                  style={{ color: meta.accentVar }}
                  className="font-display text-xl font-bold"
                >
                  {competition.code}
                </span>
                <span className="text-small text-fg-muted">{meta.short}</span>
              </Link>
            );
          })}
        </section>
      ) : null}

      {/* Latest news */}
      {news.length > 0 ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-fg">Latest news</h2>
            <Link href="/news" className="text-body text-accent-blue hover:underline">
              All news →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {news.map((article) => (
              <Link
                key={article.id}
                href={`/news/${article.slug}`}
                className="flex flex-col gap-2 rounded-xl bg-bg-elev shadow-e1 p-4 transition-colors hover:bg-bg-hover"
              >
                {article.coverUrl ? (
                  <RemoteImage
                    src={article.coverUrl}
                    alt=""
                    width={600}
                    height={338}
                    sizes="(max-width: 640px) 100vw, 320px"
                    className="aspect-video w-full rounded-md object-cover"
                  />
                ) : null}
                <h3 className="font-display font-bold text-fg">{article.title}</h3>
                {article.excerpt ? (
                  <p className="line-clamp-2 text-body text-fg-muted">
                    {article.excerpt}
                  </p>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* League snapshot */}
      {vplTop.length > 0 && vpl ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-fg">{vpl.name}</h2>
            <Link
              href={`/competitions/${vpl.slug}`}
              className="text-body text-accent-blue hover:underline"
            >
              Full table →
            </Link>
          </div>
          <StandingsTable rows={vplTop} showForm={false} />
        </section>
      ) : null}
    </div>
  );
}
