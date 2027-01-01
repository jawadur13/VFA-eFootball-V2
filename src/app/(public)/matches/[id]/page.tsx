import { ScreenTitle } from "@/components/app-shell/screen-title";
import { PageContainer } from "@/components/ui/page-container";
import { atLeastOne, isNoParam } from "@/lib/static-params";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbs, sportsEvent } from "@/lib/structured-data";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  getMatch,
  getMatchScorers,
  getMatchAward,
  getMeetings,
  getTieLegs,
  getResults,
  getFixtures,
} from "@/server/public/matches";
import { getCurrentSeason } from "@/server/public/seasons";
import { getSeasonForm, getSidePositions } from "@/server/public/standings";
import { getStageRounds } from "@/server/public/competitions";
import { positionHeading, stagePath } from "@/lib/match-context";
import { ordinal } from "@/lib/labels";
import { TeamCrest } from "@/components/public/team-crest";
import { PendingCrest, PendingName } from "@/components/public/pending-club";
import { FormGuide } from "@/components/public/form-guide";
import { ScopedHeadToHead } from "@/components/public/head-to-head";
import { getFriendlyData } from "@/server/public/friendlies";
import { between } from "@/lib/friendlies";
import { Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { COMPETITION_META } from "@/lib/competitions";
import type { SlotSource } from "@/lib/slot-source";
import { roundWithLeg } from "@/lib/tie";
import type { PublicMatch } from "@/server/public/matches";
import { OG_BASE } from "@/lib/og";
import { Breadcrumbs } from "@/components/web-shell/breadcrumbs";
import { matchCrumbs } from "@/components/web-shell/nav-model";
import { formSides, matchHeading, matchTitle, scoreLabel, scoreText, whenText } from "./hero";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<PublicMatch["status"], string> = {
  scheduled: "Scheduled",
  live: "Live",
  played: "Full time",
  postponed: "Postponed",
  bye: "Bye",
};

/** The live season's played matches; older ones render on first request. */
export async function generateStaticParams() {
  const season = await getCurrentSeason();
  /*
    The season's fixtures as well as its results: a match page that was not
    prerendered is rendered on every view (docs/18, "CPU first"), and fixtures
    are the pages people open and share before a match.
  */
  const [results, fixtures] = season
    ? await Promise.all([getResults(season.id), getFixtures(season.id)])
    : [[], []];
  const ids = new Set([...results, ...fixtures].map((match) => match.id));
  return atLeastOne([...ids].map((id) => ({ id })), "id");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: matchId } = await params;
  if (isNoParam(matchId)) return { title: "Match" };
  const match = await getMatch(matchId);
  if (!match) return { title: "Match" };

  const clubs = matchTitle(match);
  const score =
    match.status === "played" && match.homeScore !== null
      ? ` ${match.homeScore}–${match.awayScore}`
      : "";
  const title = `${clubs}${score} — ${match.competitionName}`;

  return {
    title: `${title}`,
    description: `${clubs} in the ${match.competitionName}.`,
    openGraph: { ...OG_BASE, title, type: "website" },
  };
}

/**
 * One side of the scoreline: crest over name. The name wraps to two lines under
 * the crest and clamps there, so a long club name never widens its column and
 * pushes the score off the line. Two fixed crest sizes (phone / wide) so the
 * hero is the same height before and after the image loads.
 */
function Side({
  name,
  from,
  slug,
  logo,
  won,
  decided,
}: {
  name: string | null;
  from: SlotSource | null;
  slug: string | null;
  logo: string | null;
  won: boolean;
  decided: boolean;
}) {
  const crest = (size: number) =>
    name ? <TeamCrest name={name} logoUrl={logo} size={size} /> : <PendingCrest size={size} />;
  const body = (
    <span className="flex min-w-0 flex-col items-center gap-2 text-center sm:gap-3">
      <span className="sm:hidden">
        {crest(56)}
      </span>
      <span className="hidden sm:block">
        {crest(96)}
      </span>
      <span
        className={cn(
          "min-h-[2lh] max-w-full text-body leading-snug font-display break-words sm:text-subtitle",
          // "Wretchedly Terrible FC / Beast Era FC" needs more than a club's two lines.
          name ? "line-clamp-2" : "line-clamp-4",
          won || !decided ? "text-fg" : "text-fg-body",
        )}
      >
        {name ?? <PendingName source={from} />}
      </span>
    </span>
  );

  return slug ? (
    <Link
      href={`/teams/${slug}`}
      className="flex min-w-0 justify-center rounded-lg hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {body}
    </Link>
  ) : (
    <div className="flex min-w-0 justify-center">{body}</div>
  );
}

/**
 * A match, with a page of its own.
 *
 * Every fact here was already recorded — the score, both legs of a tie, the
 * aggregate, penalties, who scored and who assisted — and none of it had
 * anywhere to be read. A match could be seen inside a list and nowhere else,
 * so there was nothing to link to and nothing to send anyone.
 */
export default async function MatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (isNoParam(id)) notFound();
  const match = await getMatch(id);
  if (!match) notFound();
  // A match from a closed season is reached through that season's archive.
  const current = await getCurrentSeason();

  const played = match.status === "played";
  const meta = COMPETITION_META[match.competitionCode];

  /*
    Both legs, whether this page is one of them or the tie above them. A leg is
    an ordinary match everywhere else on the site, so this page is where it
    says what it was half of — and a tie has nothing else to show.
  */
  const tieId = match.isTwoLegged ? match.id : match.tieId;

  const [scorers, meetings, award, legs, form, stage, positions, friendlyData] = await Promise.all([
    played ? getMatchScorers(match.id) : Promise.resolve([]),
    match.homeTeamId && match.awayTeamId
      ? getMeetings(match.homeTeamId, match.awayTeamId)
      : Promise.resolve([]),
    played ? getMatchAward(match.id) : Promise.resolve(null),
    tieId ? getTieLegs(tieId) : Promise.resolve([]),
    // Form is the season's, not this match's — "how they arrived" rather than
    // "what happened", which is the score above it.
    getCurrentSeason().then((season) => (season ? getSeasonForm(season.id) : [])),
    match.stageId ? getStageRounds(match.stageId) : Promise.resolve(null),
    // Empty for a knockout stage, which has no table.
    match.stageId && match.homeTeamId && match.awayTeamId
      ? getSidePositions(match.stageId, match.homeTeamId, match.awayTeamId)
      : Promise.resolve<Record<string, number>>({}),
    // Friendlies between the two count in the head to head (All), with a switch.
    getFriendlyData(),
  ]);

  const formOf = (teamId: string | null) =>
    teamId ? (form.find((row) => row.teamId === teamId)?.form ?? []) : [];

  const context = [
    match.stageName,
    roundWithLeg(match.roundLabel, match),
    match.decides ? "Supermatch" : null,
    match.groupName,
  ]
    .filter(Boolean)
    .join(" · ");

  /*
    The aggregate to quote: a leg reads it off its tie, a tie off its own score,
    a supermatch off the tie it settled (level, so either way round is the same).
  */
  const aggregate = match.isTwoLegged
    ? played && match.homeScore !== null && match.awayScore !== null
      ? { home: match.homeScore, away: match.awayScore }
      : null
    : match.tie
      ? { home: match.tie.homeScore, away: match.tie.awayScore }
      : match.decides && match.decides.homeScore !== null && match.decides.awayScore !== null
        ? { home: match.decides.homeScore, away: match.decides.awayScore }
        : null;
  const path = stagePath({
    roundNumber: match.roundNumber,
    roundLabel: match.decides?.roundLabel ?? match.roundLabel,
    bracketSlot: match.bracketSlot,
    rounds: stage?.type === "knockout" ? stage.rounds : null,
    aggregate,
  });
  // Worth a line only when it adds something the hero does not already say.
  const showPath = path !== null && (aggregate !== null || path.includes("→"));

  const formRows = match.homeTeamId && match.awayTeamId
    ? formSides([
        { name: match.homeName ?? "TBD", teamId: match.homeTeamId, results: formOf(match.homeTeamId) },
        { name: match.awayName ?? "TBD", teamId: match.awayTeamId, results: formOf(match.awayTeamId) },
      ])
    : [];
  const when = whenText(match.gameweekLabel, match.gameweekDate);
  // The app's Back: a match from a closed season goes up to that season's results.
  const archived = match.seasonSlug !== null && match.seasonSlug !== (current?.slug ?? null);
  const sidePositions = [
    { teamId: match.homeTeamId, name: match.homeName, slug: match.homeSlug },
    { teamId: match.awayTeamId, name: match.awayName, slug: match.awaySlug },
  ].flatMap((side) =>
    side.teamId && positions[side.teamId] ? [{ ...side, rank: positions[side.teamId] }] : [],
  );
  const backHref = archived ? `/seasons/${match.seasonSlug}/results` : "/results";

  const homeScorers = scorers.filter((row) => row.teamId === match.homeTeamId);
  const awayScorers = scorers.filter((row) => row.teamId === match.awayTeamId);

  return (
    <PageContainer kind="dashboard">
      <div className="flex flex-col gap-6">
        <ScreenTitle title={matchTitle(match)} backHref={backHref} />
        <JsonLd
          data={sportsEvent({
            id: match.id,
            homeName: match.homeName,
            awayName: match.awayName,
            homeSlug: match.homeSlug,
            awaySlug: match.awaySlug,
            competitionName: match.competitionName,
            status: match.status,
            homeScore: match.homeScore,
            awayScore: match.awayScore,
          })}
        />
        <JsonLd
          data={breadcrumbs(
            // The same trail as the visible one (archived → the season results), minus the match itself.
            matchCrumbs(match, current?.slug ?? null).flatMap((crumb) =>
              crumb.href ? [{ name: crumb.label, path: crumb.href }] : [],
            ),
          )}
        />
        <Breadcrumbs items={matchCrumbs(match, current?.slug ?? null)} />

        <h1 className="sr-only">{matchHeading(match)}</h1>

        {/* The scoreline. */}
        <section
          style={{ ["--comp" as string]: meta.accentVar }}
          className="comp-wash comp-edge flex flex-col gap-3 overflow-hidden rounded-2xl bg-bg-elev p-3 shadow-e2 sm:gap-6 sm:p-8 wide:p-10"
        >
          <div className="flex flex-col items-center gap-1 text-center">
            <span className="flex max-w-full items-center justify-center gap-x-2">
              <Image src={meta.logo} alt="" width={24} height={24} className="shrink-0" />
              <span className="truncate text-small text-fg-muted">
                {match.competitionName}
                {context ? <span className="text-fg-subtle"> · {context}</span> : null}
              </span>
            </span>
            {showPath ? (
              <span data-slot="stage-path" className="text-small font-medium text-fg-body">
                {path}
              </span>
            ) : null}
            <span className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
              {when ? <span className="text-small text-fg-muted">{when}</span> : null}
              <Badge variant={played ? "default" : "secondary"}>{STATUS_LABEL[match.status]}</Badge>
            </span>
          </div>

          <div className="mx-auto grid w-full max-w-4xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-6">
            <Side
              name={match.homeName}
              from={match.homeFrom}
              slug={match.homeSlug}
              logo={match.homeLogo}
              won={played && match.winnerTeamId === match.homeTeamId}
              decided={played && match.winnerTeamId !== null}
            />

            <div className="flex min-w-[5.5rem] shrink-0 flex-col items-center gap-1 pt-3 sm:min-w-40 sm:pt-8">
              <span
                aria-hidden="true"
                className="text-display font-display tabular-nums whitespace-nowrap text-fg sm:text-[3.5rem] sm:leading-none wide:text-[4.5rem]"
              >
                {scoreText(match)}
              </span>
              {scoreLabel(match) ? <span className="sr-only">{scoreLabel(match)}</span> : null}
              {match.isTwoLegged ? (
                <span className="text-small text-fg-subtle">on aggregate</span>
              ) : null}
              {played && match.penalties && match.homePens !== null ? (
                <span className="text-small text-fg-muted">
                  Penalties {match.homePens}–{match.awayPens}
                </span>
              ) : null}
            </div>

            <Side
              name={match.awayName}
              from={match.awayFrom}
              slug={match.awaySlug}
              logo={match.awayLogo}
              won={played && match.winnerTeamId === match.awayTeamId}
              decided={played && match.winnerTeamId !== null}
            />
          </div>
        </section>

        {/* Below xl one column; at xl the story on the left, the context on the right. */}
        <div className="flex flex-col gap-6 xl:grid xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:items-start xl:gap-8">
          <div className="flex min-w-0 flex-col gap-6">
        {/*
          A supermatch, from its own page.

          Nothing else on this page would tell you: it is an ordinary knockout
          match with a Gameweek and a score, and it counts in both clubs' records
          like any other. The tie it settled is the only thing that explains why
          these two met a third time.
        */}
        {match.decides ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-subtitle font-display text-fg">Supermatch</h2>
            <p className="text-body text-fg-muted">
              {match.decides.roundLabel ?? "The tie"} finished level —{" "}
              <Link
                href={`/matches/${match.decides.id}`}
                className="hover:underline"
              >
                {match.decides.homeName} {match.decides.homeScore}–
                {match.decides.awayScore} {match.decides.awayName} on aggregate
              </Link>
              . This match decided it
              {match.decides.winnerName ? (
                <>
                  , and{" "}
                  {match.decides.winnerSlug ? (
                    <Link
                      href={`/teams/${match.decides.winnerSlug}`}
                      className="hover:underline"
                    >
                      {match.decides.winnerName}
                    </Link>
                  ) : (
                    match.decides.winnerName
                  )}{" "}
                  went through
                </>
              ) : null}
              .
            </p>
          </section>
        ) : null}

        {/*
          Both legs of the tie, from either side of it: the tie's own page lists
          them, and a leg's page shows the pair with itself marked.
        */}
        {legs.length > 0 ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-subtitle font-display text-fg">
              {match.isTwoLegged ? "Both legs" : "The tie"}
            </h2>
            {!match.isTwoLegged && match.tie ? (
              <p className="text-body text-fg-muted">
                <Link
                  href={`/matches/${match.tie.id}`}
                  className="hover:underline"
                >
                  {match.tie.homeScore}–{match.tie.awayScore} on aggregate
                </Link>
                {match.tie.deciderMatchId ? (
                  <>
                    {" · "}
                    <Link
                      href={`/matches/${match.tie.deciderMatchId}`}
                      className="hover:underline"
                    >
                      settled by a supermatch
                    </Link>
                  </>
                ) : null}
                {match.tie.winnerName ? (
                  <>
                    {" · "}
                    {match.tie.winnerSlug ? (
                      <Link
                        href={`/teams/${match.tie.winnerSlug}`}
                        className="hover:underline"
                      >
                        {match.tie.winnerName}
                      </Link>
                    ) : (
                      match.tie.winnerName
                    )}{" "}
                    advanced
                  </>
                ) : null}
              </p>
            ) : null}

            {/*
              The tie's own page, saying the same thing from above: level after
              two legs, and a third match decided it.
            */}
            {match.isTwoLegged && match.deciderMatchId ? (
              <p className="text-body text-fg-muted">
                Level after both legs.{" "}
                <Link
                  href={`/matches/${match.deciderMatchId}`}
                  className="hover:underline"
                >
                  A supermatch settled it
                </Link>
                .
              </p>
            ) : null}
            <ul className="flex flex-col gap-2">
              {legs.map((leg) => (
                <li key={leg.id}>
                  <Link
                    href={`/matches/${leg.id}`}
                    aria-current={leg.id === match.id ? "page" : undefined}
                    className={
                      "flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 shadow-e1 transition-colors hover:bg-bg-hover " +
                      (leg.id === match.id ? "bg-bg-raised" : "bg-bg-elev")
                    }
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="text-body text-fg-body">
                        {leg.homeName} v {leg.awayName}
                      </span>
                      <span className="text-small text-fg-subtle">
                        Leg {leg.leg}
                        {leg.gameweekLabel ? ` · ${leg.gameweekLabel}` : ""}
                      </span>
                    </span>
                    <span className="text-stat font-display tabular-nums text-fg">
                      {leg.status === "played"
                        ? `${leg.homeScore} – ${leg.awayScore}`
                        : "v"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/*
          The award sits above the goals because it is the shorter answer to
          "who won it for them" — and unlike the goals it is one name.
        */}
        {award ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-subtitle font-display text-fg">
              Man of the match
            </h2>
            <Link
              href={`/players/${award.playerId}`}
              className="flex flex-wrap items-center gap-3 rounded-xl bg-bg-elev p-4 shadow-e1 transition-colors hover:bg-bg-hover"
            >
              <Star className="size-5 shrink-0 text-warning" aria-hidden="true" />
              <span className="text-subtitle font-display text-fg">
                {award.playerName}
              </span>
              {award.teamName ? (
                <span className="text-body text-fg-muted">{award.teamName}</span>
              ) : null}
            </Link>
          </section>
        ) : null}

        {/* Who did it. */}
        {played ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-subtitle font-display text-fg">
              Goals and assists
            </h2>
            {scorers.length === 0 ? (
              <p className="rounded-xl bg-bg-elev p-6 text-center text-body text-fg-muted shadow-e1">
                No goals or assists were recorded for this match.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  { name: match.homeName, rows: homeScorers },
                  { name: match.awayName, rows: awayScorers },
                ].map((side, index) => (
                  <div
                    key={index}
                    className="flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1"
                  >
                    <span className="text-small tracking-wide text-fg-subtle uppercase">
                      {side.name ?? "TBD"}
                    </span>
                    {side.rows.length === 0 ? (
                      <span className="text-body text-fg-subtle">
                        Nothing recorded.
                      </span>
                    ) : (
                      <ul className="flex flex-col gap-1">
                        {side.rows.map((row) => (
                          <li key={row.playerId}>
                            <Link
                              href={`/players/${row.playerId}`}
                              className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-bg-hover"
                            >
                              <span className="min-w-0 truncate text-body text-fg">
                                {row.playerName}
                              </span>
                              <span className="flex shrink-0 gap-2 text-small text-fg-muted">
                                {row.goals > 0 ? (
                                  <span className="text-fg">
                                    {row.goals === 1
                                      ? "Goal"
                                      : `${row.goals} goals`}
                                  </span>
                                ) : null}
                                {row.assists > 0 ? (
                                  <span>
                                    {row.assists === 1
                                      ? "Assist"
                                      : `${row.assists} assists`}
                                  </span>
                                ) : null}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

          </div>

          <div className="flex min-w-0 flex-col gap-6">
        {/* Each side's place in the table; the label says now or final. */}
        {sidePositions.length > 0 ? (
          <section data-slot="league-positions" className="flex flex-col gap-3">
            <h2 className="text-subtitle font-display text-fg">{positionHeading(archived)}</h2>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
              {sidePositions.map((side) => (
                <li
                  key={side.teamId}
                  className="flex items-center justify-between gap-3 rounded-xl bg-bg-elev p-4 shadow-e1"
                >
                  <span className="min-w-0 truncate text-body text-fg-body">{side.name ?? "TBD"}</span>
                  <span className="text-stat font-display tabular-nums text-fg">{ordinal(side.rank)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* How they arrived: only clubs with results, never a dash. */}
        {formRows.length > 0 ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-subtitle font-display text-fg">Form</h2>
            <p className="text-small text-fg-subtle">
              Last five across every competition this season, oldest first.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
              {formRows.map((side) => (
                <div
                  key={side.teamId}
                  className="flex items-center justify-between gap-3 rounded-xl bg-bg-elev p-4 shadow-e1"
                >
                  <span className="min-w-0 truncate text-body text-fg-body">{side.name}</span>
                  <FormGuide results={side.results} />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* What these two have done to each other before. */}
        {match.homeTeamId && match.awayTeamId ? (
          <ScopedHeadToHead
            home={{
              teamId: match.homeTeamId,
              name: match.homeName ?? "TBD",
              slug: match.homeSlug,
              logo: match.homeLogo,
            }}
            away={{
              teamId: match.awayTeamId,
              name: match.awayName ?? "TBD",
              slug: match.awaySlug,
              logo: match.awayLogo,
            }}
            official={meetings}
            friendlies={between(friendlyData.friendlies, match.homeTeamId, match.awayTeamId)}
            exclude={match.id}
          />
        ) : null}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
