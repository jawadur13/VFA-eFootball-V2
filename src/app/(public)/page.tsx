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
    new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="flex flex-col gap-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-primary-2)] px-4 py-10 text-center sm:px-6 sm:py-14">
        <div className="flex flex-col items-center gap-5">
          <Image src="/logos/VFA_logo.webp" alt="VFA" width={96} height={96} priority />
          <h1 className="font-display text-3xl font-bold text-fg sm:text-4xl md:text-5xl">
            Virtual Football Association
          </h1>
          <p className="max-w-xl text-lg text-fg-body">
            The official home of VFA eFootball — tournaments, leagues, fixtures,
            standings and player stats.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Badge variant="secondary">{season.name}</Badge>
            {gameweek ? (
              <Badge>
                Gameweek {gameweek.number} · deadline {formatDeadline(gameweek.deadline)}
              </Badge>
            ) : null}
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link href="/competitions">Explore competitions</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/standings">View standings</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Competition tiles */}
      {competitions.length > 0 ? (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {competitions.map((competition) => {
            const meta = COMPETITION_META[competition.code];
            return (
              <Link
                key={competition.id}
                href={`/competitions/${competition.slug}`}
                className="flex flex-col items-center gap-3 rounded-xl border border-border bg-bg-elev p-5 text-center transition-colors hover:bg-bg-hover"
              >
                <Image src={meta.logo} alt="" width={56} height={56} />
                <span
                  style={{ color: meta.accentVar }}
                  className="font-display text-xl font-bold"
                >
                  {competition.code}
                </span>
                <span className="text-xs text-fg-muted">{meta.short}</span>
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
            <Link href="/news" className="text-sm text-accent-blue hover:underline">
              All news →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {news.map((article) => (
              <Link
                key={article.id}
                href={`/news/${article.slug}`}
                className="flex flex-col gap-2 rounded-lg border border-border bg-bg-elev p-4 transition-colors hover:bg-bg-hover"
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
                  <p className="line-clamp-2 text-sm text-fg-muted">{article.excerpt}</p>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Fixtures and results */}
      <section className="grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-fg">Upcoming</h2>
            <Link href="/fixtures" className="text-sm text-accent-blue hover:underline">
              All fixtures →
            </Link>
          </div>
          {fixtures.length > 0 ? (
            <div className="flex flex-col gap-3">
              {fixtures.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          ) : (
            <EmptyState>No fixtures published yet.</EmptyState>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-fg">Recent results</h2>
            <Link href="/results" className="text-sm text-accent-blue hover:underline">
              All results →
            </Link>
          </div>
          {results.length > 0 ? (
            <div className="flex flex-col gap-3">
              {results.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          ) : (
            <EmptyState>No results recorded yet.</EmptyState>
          )}
        </div>
      </section>

      {/* League snapshot */}
      {vplTop.length > 0 && vpl ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-fg">{vpl.name}</h2>
            <Link
              href={`/competitions/${vpl.slug}`}
              className="text-sm text-accent-blue hover:underline"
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
