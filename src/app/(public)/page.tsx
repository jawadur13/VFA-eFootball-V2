import Image from "next/image";
import { PageContainer } from "@/components/ui/page-container";
import { RemoteImage } from "@/components/public/remote-image";
import Link from "next/link";
import { getCurrentSeason } from "@/server/public/seasons";
import { listCompetitions } from "@/server/public/competitions";
import { getCurrentGameweek } from "@/server/public/gameweeks";
import { getFixtures, getResults } from "@/server/public/matches";
import { getCompetitionTables, getSeasonForm } from "@/server/public/standings";
import { getLeaderboard } from "@/server/public/stats";
import { listSeasonHonours, type SeasonHonours } from "@/server/public/honours";
import { DeadlineCountdown } from "@/components/public/deadline-countdown";
import { FormGuide } from "@/components/public/form-guide";
import { TeamCrest } from "@/components/public/team-crest";
import { listNews } from "@/server/public/content";
import { MatchCard } from "@/components/public/match-card";
import { StandingsTable } from "@/components/public/standings-table";
import { EmptyState } from "@/components/public/empty-state";
import { COMPETITION_META } from "@/lib/competitions";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/og";
import { formatLeague } from "@/lib/league-time";
import { AuctionHomeBanner } from "@/features/auction/promo-links"; // Season 09 auction — temporary

/*
  The one page that has to name its own canonical URL.

  `OG_BASE` sets `url: "./"`, which Next resolves against the page's path — and
  the root route's internal path is "/index", so the home page was the single
  page on the site advertising an address that does not exist.
*/
export const metadata = {
  // The banner has to be repeated: this block replaces the layout's, images
  // and all. `ui:og` caught it missing within a minute of it being written.
  openGraph: { ...OG_BASE, url: "/", images: [DEFAULT_OG_IMAGE] },
};

export default async function Home() {
  const season = await getCurrentSeason();

  // Between seasons there is still plenty to show: the archive, the news and
  // whatever is coming next. A one-line "being set up" page hid all of it.
  if (!season) {
    return (
      <PageContainer kind="dashboard">
        <OffSeasonHome />
      </PageContainer>
    );
  }

  // The league snapshot needs the competition list first; chain it inside the
  // batch rather than after it, so it does not wait for everything else.
  const competitionsPromise = listCompetitions(season.id);
  const vplTablesPromise = competitionsPromise.then((all) => {
    const vpl = all.find((c) => c.code === "VPL");
    return vpl ? getCompetitionTables(vpl.id) : [];
  });
  const [
    competitions,
    gameweek,
    fixtures,
    results,
    news,
    scorers,
    form,
    seasons,
    vplTables,
  ] = await Promise.all([
      competitionsPromise,
      getCurrentGameweek(season.id),
      getFixtures(season.id, 4),
      getResults(season.id, 4),
      listNews(4),
      getLeaderboard({ seasonId: season.id, metric: "goals", limit: 5 }),
      getSeasonForm(season.id),
      listSeasonHonours(),
      vplTablesPromise,
    ]);

  // The lead article carries the hero when it has a cover; the rest are cards.
  const [lead, ...moreNews] = news;

  /*
    Form is ranked across the whole season, so the three shown are the three
    clubs playing best right now rather than the top of any one table. A club
    with fewer than three results has not established a run worth showing.
  */
  const hottest = form.filter((row) => row.form.length >= 3).slice(0, 3);

  /*
    The most recent *closed* season, for the shelf at the foot of the page.
    There is none yet — the system is here so that the day you close Season 9
    the card appears without another change.
  */
  const lastSeason = seasons.find((entry) => entry.seasonSlug !== season.slug) ?? null;

  // League snapshot: the top of the Premier League table.
  const vpl = competitions.find((c) => c.code === "VPL");
  const vplTop = vplTables[0]?.rows.slice(0, 5) ?? [];

  const formatDeadline = (iso: string) =>
    formatLeague(iso, "datetime");

  return (
    <PageContainer kind="dashboard">
      <div className="flex flex-col gap-10">
        <HomeHero
          badges={
            <>
              <Badge variant="secondary">{season.name}</Badge>
              {gameweek ? (
                <Badge>{gameweek.name ?? `Gameweek ${gameweek.number}`}</Badge>
              ) : null}
            </>
          }
          aside={
            gameweek ? (
              <div className="flex flex-col gap-2">
                <span className="text-small tracking-wide text-fg-muted uppercase">
                  Deadline closes in
                </span>
                <DeadlineCountdown deadline={gameweek.deadline} />
                {/* The date itself, for anyone who wants to plan around it. */}
                <span className="text-small text-fg-subtle">
                  {formatDeadline(gameweek.deadline)}
                </span>
              </div>
            ) : null
          }
          actions={
            <>
              <Button asChild>
                <Link href="/standings">Standings</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/fixtures">Fixtures</Link>
              </Button>
            </>
          }
          lead={lead}
        />

        <AuctionHomeBanner />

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

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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

        {/* Who is scoring, and who is on a run. */}
        {scorers.length > 0 || hottest.length > 0 ? (
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {scorers.length > 0 ? (
              <div className="flex flex-col gap-3 rounded-xl bg-bg-elev p-5 shadow-e1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-subtitle font-display text-fg">Golden Boot race</h2>
                  <Link
                    href="/stats"
                    className="text-small text-accent-blue hover:underline"
                  >
                    All scorers →
                  </Link>
                </div>

                <ol className="flex flex-col gap-1">
                  {scorers.map((row, index) => (
                    <li key={row.playerId}>
                      <Link
                        href={`/players/${row.playerId}`}
                        className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-bg-hover"
                      >
                        {/* Gold for the leader only, so it still means something. */}
                        <span
                          className={
                            index === 0
                              ? "w-5 text-center text-rank text-gold"
                              : "w-5 text-center text-rank text-fg-subtle"
                          }
                        >
                          {index + 1}
                        </span>
                        <TeamCrest name={row.teamName} logoUrl={row.teamLogo} size={28} />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-body font-medium text-fg">
                            {row.playerName}
                          </span>
                          <span className="truncate text-small text-fg-subtle">
                            {row.teamName}
                          </span>
                        </span>
                        <span className="text-stat font-display text-fg">{row.goals}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {hottest.length > 0 ? (
              <div className="flex flex-col gap-3 rounded-xl bg-bg-elev p-5 shadow-e1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-subtitle font-display text-fg">In form</h2>
                  <span className="text-small text-fg-subtle">
                    Across every competition
                  </span>
                </div>

                <ul className="flex flex-col gap-1">
                  {hottest.map((row) => (
                    <li key={row.teamId}>
                      <Link
                        href={row.teamSlug ? `/teams/${row.teamSlug}` : "/teams"}
                        className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-bg-hover"
                      >
                        <TeamCrest name={row.teamName} logoUrl={row.teamLogo} size={32} />
                        <span className="min-w-0 flex-1 truncate text-body font-medium text-fg">
                          {row.teamName}
                        </span>
                        <FormGuide results={row.form} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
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
                    className="text-subtitle font-display"
                  >
                    {competition.code}
                  </span>
                  <span className="text-small text-fg-muted">{meta.short}</span>
                </Link>
              );
            })}
          </section>
        ) : null}

        <NewsGrid articles={moreNews} />

        {/* League snapshot */}
        {vplTop.length > 0 && vpl ? (
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-title font-display text-fg">{vpl.name}</h2>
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

        {lastSeason ? <LastSeasonShelf season={lastSeason} /> : null}
      </div>
    </PageContainer>
  );
}

type NewsItem = Awaited<ReturnType<typeof listNews>>[number];

/**
 * The page between seasons: the last season closed, the next not yet active.
 * Everything here is archive or news, so it needs no season id.
 */
async function OffSeasonHome() {
  const [news, seasons] = await Promise.all([listNews(4), listSeasonHonours()]);
  const [lead, ...moreNews] = news;
  const lastSeason = seasons[0] ?? null;

  return (
    <div className="flex flex-col gap-10">
      <HomeHero
        badges={
          <>
            <Badge variant="secondary">Off-season</Badge>
            {lastSeason ? <Badge>{lastSeason.seasonName} complete</Badge> : null}
          </>
        }
        aside={
          <p className="max-w-xs text-body text-fg-muted">
            The next season is being set up. Fixtures and tables appear here as
            soon as it starts.
          </p>
        }
        actions={
          <>
            <Button asChild>
              <Link href="/honours">Honours</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/seasons">Season archive</Link>
            </Button>
          </>
        }
        lead={lead}
      />

      <AuctionHomeBanner />

      {lastSeason ? <LastSeasonShelf season={lastSeason} /> : null}

      <NewsGrid articles={moreNews} />
    </div>
  );
}

/** The band at the top of the page, in season and out of it. */
function HomeHero({
  badges,
  aside,
  actions,
  lead,
}: {
  badges: React.ReactNode;
  aside: React.ReactNode;
  actions: React.ReactNode;
  lead: NewsItem | undefined;
}) {
  return (
    /*
      A band rather than a splash screen. The old hero spent the whole first
      screen on a logo and a sentence describing what the nav above it
      already says, and pushed the actual football below the fold.
    */
    <section className="relative overflow-hidden rounded-2xl shadow-e3">
      {/*
        The banner is the only artwork the project has. It sits behind the hero
        at low opacity under a gradient that runs dark on the left, so the text
        has a solid ground to sit on however the image crops at a given width.
      */}
      <Image
        src="/logos/VFA_banner.webp"
        alt=""
        fill
        preload
        sizes="(max-width: 1280px) 100vw, 1280px"
        className="object-cover object-center opacity-30"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[var(--brand-primary)] via-[var(--brand-primary)]/85 to-[var(--brand-primary-2)]/60" />

      <div className="relative flex flex-col gap-6 px-5 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Image src="/logos/VFA_logo.webp" alt="VFA" width={64} height={64} preload />
            <div className="flex flex-col gap-2">
              <h1 className="text-title font-display text-fg sm:text-display">
                Virtual Football Alliance
              </h1>
              <div className="flex flex-wrap items-center gap-2">{badges}</div>
            </div>
          </div>
          {aside}
        </div>

        <div className="flex flex-wrap gap-2">
          {actions}
          {lead ? (
            // A long headline wraps on a phone instead of running off the band.
            <Button asChild variant="ghost" className="h-auto min-h-9 max-w-full shrink whitespace-normal py-2 text-left">
              <Link href={`/news/${lead.slug}`}>Latest: {lead.title}</Link>
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function NewsGrid({ articles }: { articles: NewsItem[] }) {
  if (articles.length === 0) return null;
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-title font-display text-fg">Latest news</h2>
        <Link href="/news" className="text-body text-accent-blue hover:underline">
          All news →
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {articles.map((article) => (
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
            <h3 className="text-subtitle font-display text-fg">{article.title}</h3>
            {article.excerpt ? (
              <p className="line-clamp-2 text-body text-fg-muted">{article.excerpt}</p>
            ) : null}
          </Link>
        ))}
      </div>
    </section>
  );
}

/**
 * How the last closed season finished: a card per champion, and the season's
 * Golden Boot (the combined award, which has no competition) beside them.
 */
function LastSeasonShelf({ season }: { season: SeasonHonours }) {
  const champions = season.competitions
    .map((competition) => ({
      competition: competition.competitionName,
      code: competition.competitionCode,
      champion: competition.champion?.subjectName ?? null,
      slug: competition.champion?.teamSlug ?? null,
    }))
    .filter((row) => row.champion);
  const goldenBoot =
    season.competitions.find((competition) => competition.competitionId === null)
      ?.topScorers ?? [];
  if (champions.length === 0 && goldenBoot.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-title font-display text-fg">{season.seasonName}</h2>
          <p className="text-small text-fg-muted">How the last season finished.</p>
        </div>
        <Link href="/honours" className="text-body text-accent-blue hover:underline">
          All honours →
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {champions.map((row) => {
          const meta = row.code ? COMPETITION_META[row.code] : null;
          return (
            <div
              key={row.competition}
              style={meta ? { ["--comp" as string]: meta.accentVar } : undefined}
              className={`flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1 ${
                meta ? "comp-wash comp-edge overflow-hidden" : ""
              }`}
            >
              <span className="flex items-center gap-2">
                <Trophy className="size-4 shrink-0 text-gold" aria-hidden="true" />
                <span className="truncate text-small text-fg-subtle">{row.competition}</span>
              </span>
              {row.slug ? (
                <Link
                  href={`/teams/${row.slug}`}
                  className="text-subtitle font-display text-fg hover:underline"
                >
                  {row.champion}
                </Link>
              ) : (
                <span className="text-subtitle font-display text-fg">{row.champion}</span>
              )}
            </div>
          );
        })}
        {goldenBoot.length > 0 ? (
          <div className="flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1">
            <span className="flex items-center gap-2">
              <Trophy className="size-4 shrink-0 text-gold" aria-hidden="true" />
              <span className="truncate text-small text-fg-subtle">Golden Boot</span>
            </span>
            <span className="text-subtitle font-display text-fg">
              {goldenBoot.map((award) => award.subjectName).join(" · ")}
            </span>
            {goldenBoot[0].value !== null ? (
              <span className="text-small text-fg-muted">{goldenBoot[0].value} goals</span>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
