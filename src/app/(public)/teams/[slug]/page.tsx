import { ScreenTitle } from "@/components/app-shell/screen-title";
import { PageContainer } from "@/components/ui/page-container";
import { Breadcrumbs } from "@/components/web-shell/breadcrumbs";
import { HistoryPanel, OpponentsPanel, SquadPanel } from "./team-panels";
import { atLeastOne } from "@/lib/static-params";
import { JsonLd } from "@/components/json-ld";
import { sportsTeam } from "@/lib/structured-data";
import { listTeams } from "@/server/public/teams";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/public/list-skeleton";
import { notFound } from "next/navigation";
import { getCurrentSeason } from "@/server/public/seasons";
import { getTeamBySlug, getSquad, getClubHistory, getClubSeasonSquads, getClubManagers } from "@/server/public/teams";
import { getTeamMatches, getTeamMatchesAllTime } from "@/server/public/matches";
import { StatTile } from "@/components/ui/stat";
import { UrlTabs } from "@/components/ui/url-tabs";
import { byOpponent, type SidedMatch } from "@/lib/head-to-head";
import { matchesText } from "@/lib/filter";
import { parseListParams } from "@/lib/list-params";
import { SQUAD_SORT, matchesPosition, orderSquad, type SquadSort } from "@/lib/squad-order";

/** Columns the opponents table may be ordered by; the first is the default. */
const OPPONENT_SORT = [
  "played",
  "name",
  "won",
  "drawn",
  "lost",
  "goalsFor",
  "goalsAgainst",
] as const;
import { getTeamHonours } from "@/server/public/honours";
import { HonoursStrip } from "@/components/public/honours-strip";
import { TeamCrest } from "@/components/public/team-crest";
import { SocialRow } from "@/components/public/social-row";
import { MatchList } from "@/components/public/match-list";
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { EntityHeader } from "@/components/ui/page-header";
import { OG_BASE } from "@/lib/og";

/** Every club is known at build time, so each profile prerenders. */
export async function generateStaticParams() {
  return atLeastOne((await listTeams()).map((team) => ({ slug: team.slug })), "slug");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const team = await getTeamBySlug(slug);
  return {
    title: `${team?.name ?? "Team"}`,
    description: team?.bio ?? undefined,
    // The crest becomes the tab icon; clubs without one fall back to the VFA mark.
    icons: { icon: team?.logo_url ?? "/icon.png" },
    /*
      No `images` key here, deliberately. `opengraph-image.tsx` in this folder
      draws the club's card, and Next skips a file-based image whenever the
      page's own metadata mentions images at all — even when the value works
      out to undefined, which is how a club with no crest ended up sharing
      with no picture whatsoever.
    */
    openGraph: {
      ...OG_BASE,
      title: team?.name,
      description: team?.bio ?? undefined,
    },
  };
}

type TeamSearch = Promise<{
    q?: string;
    sort?: string;
    dir?: string;
    /*
      The squad keeps its own four. Two sortable tables on one page sharing
      `?sort=` would mean choosing a column in the opponents table silently
      reordering the squad behind the tab you cannot see.
    */
    sq?: string;
    pos?: string;
    psort?: string;
    pdir?: string;
  }>;

export default async function TeamProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: TeamSearch;
}) {
  const { slug } = await params;
  const [team, season] = await Promise.all([getTeamBySlug(slug), getCurrentSeason()]);
  if (!team) notFound();

  // The header and the all-time record prerender; the tabs read `?q=`, `?sq=` ... so they stream.
  const [history, pastManagers] = await Promise.all([
    getClubHistory(team.id),
    getClubManagers(team.id),
  ]);
  const manager = team.managers;

  /*
    A club with nobody on `teams.manager_id` may still have been run by someone.
    Chatgaiya FC is the case: Tashil Tazim had it in Seasons 1, 3 and 4 and runs
    The Hate Central FC now, and that column is unique because four RLS rules
    read it to decide who may edit a club — so he cannot be on both. The
    snapshots know, and the header asks them when the column is empty.
  */
  const formerManagers = manager ? [] : pastManagers;

  return (
    <PageContainer kind="dashboard">
      <div className="flex flex-col gap-6">
        <ScreenTitle title={team.name} />
        <Breadcrumbs items={[{ label: "Clubs", href: "/teams" }, { label: team.name }]} />
        <JsonLd
          data={sportsTeam({
            name: team.name,
            slug: team.slug,
            logoUrl: team.logo_url,
            description: team.bio,
            founded: team.founded,
          })}
        />
        <EntityHeader
          media={<TeamCrest name={team.name} logoUrl={team.logo_url} size={72} />}
          title={team.name}
          meta={
            <>
              <span>{team.short_name}</span>
              {manager ? (
                <Link
                  href={`/managers/${manager.id}`}
                  className="text-accent-blue hover:underline"
                >
                  {manager.name}
                  {manager.nickname ? ` (${manager.nickname})` : ""}
                </Link>
              ) : null}
              {formerManagers.map((past) =>
                past.managerId ? (
                  <Link
                    key={past.managerId}
                    href={`/managers/${past.managerId}`}
                    className="text-accent-blue hover:underline"
                  >
                    {past.name}
                  </Link>
                ) : (
                  <span key={past.name}>{past.name}</span>
                ),
              )}
              {team.founded ? <span>Est. {team.founded}</span> : null}
              {team.status === "retired" ? <Badge variant="outline">Inactive</Badge> : null}
            </>
          }
        />

        {/*
          Counted from matches, not summed from tables — a knockout stage has no
          table, so a sum of tables would lose every cup run the club ever had.
        */}
        {history.allTime.played > 0 ? (
          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-subtitle font-display text-fg">All-time record</h2>
              <span className="text-small text-fg-subtle">
                {`All competitions, ${history.seasons.length} campaign${
                  history.seasons.length === 1 ? "" : "s"
                }`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              <StatTile label="Played" value={history.allTime.played} />
              <StatTile label="Won" value={history.allTime.won} />
              <StatTile label="Drawn" value={history.allTime.drawn} />
              <StatTile label="Lost" value={history.allTime.lost} />
              <StatTile label="Scored" value={history.allTime.goalsFor} />
              <StatTile label="Conceded" value={history.allTime.goalsAgainst} />
              <StatTile label="Win rate" value={`${history.allTime.winRate.toFixed(0)}%`} />
            </div>
          </section>
        ) : null}

        <Suspense fallback={<ListSkeleton variant="rows" rows={6} />}>
          <TeamTabs team={team} season={season} searchParams={searchParams} />
        </Suspense>
      </div>
    </PageContainer>
  );
}

type Team = NonNullable<Awaited<ReturnType<typeof getTeamBySlug>>>;

/** Everything under the header: squad, fixtures, history, opponents. Reads the search params. */
async function TeamTabs({
  team,
  season,
  searchParams,
}: {
  team: Team;
  season: Awaited<ReturnType<typeof getCurrentSeason>>;
  searchParams: TeamSearch;
}) {
  const query = await searchParams;
  const [squad, matches, honours, history, allMatches, seasonSquads] =
    await Promise.all([
      getSquad(team.id),
      season ? getTeamMatches(team.id, season.id) : Promise.resolve([]),
      getTeamHonours(team.id),
      getClubHistory(team.id),
      getTeamMatchesAllTime(team.id),
      getClubSeasonSquads(team.id),
    ]);

  const fixtures = matches.filter((m) => m.status !== "played");
  const results = matches.filter((m) => m.status === "played");

  /*
    The current season is kept apart from everything before it.

    A club with seven seasons behind it would otherwise bury this week's fixture
    under six hundred old results — so "This season" is its own tab and stays
    the one that opens, and the archive is a second tab that holds the lot,
    current season included, for when you want the whole record.
  */
  const past = allMatches.filter((m) => m.seasonNumber !== (season?.number ?? -1));

  /*
    Every opponent, rather than a dropdown to pick one.

    A picker asks you to guess who is worth comparing before it will tell you
    anything; a table of the lot puts the rivalry, and the club they have never
    beaten, in front of you. It costs nothing — the matches are already here.
  */
  const opponents = byOpponent(allMatches as SidedMatch[], team.id);

  // Either older matches, or a squad recorded for any season at all.
  const hasHistory = past.length > 0 || seasonSquads.length > 0;

  /*
    Both tabs below hold more than a screenful for a club with any history —
    Blaze Dominion have 123 matches and have met 23 clubs — so both are
    searchable, and the opponents table sorts on any column. `q` is shared:
    typing a club narrows the match list and the opponent list at once, which
    is the same question asked twice.
  */
  const q = (query.q ?? "").trim();

  const { sort, ascending } = parseListParams(query, {
    sortable: OPPONENT_SORT,
    defaultDir: "desc",
  });

  /*
    A squad is 24 to 38 people, which is more than a screenful and enough to
    lose somebody in — so it searches by name, narrows to one position, and
    sorts on any of its four columns.
  */
  const squadQuery = (query.sq ?? "").trim();
  const position = (query.pos ?? "").trim();
  const squadOrder = parseListParams(
    { q: query.sq, sort: query.psort, dir: query.pdir },
    { sortable: SQUAD_SORT },
  );

  const shownSquad = orderSquad(
    squad.filter(
      (player) =>
        matchesPosition(player, position) &&
        matchesText([player.name, player.position], squadQuery),
    ),
    squadOrder.sort as SquadSort,
    squadOrder.ascending,
  );

  const searchedMatches = allMatches.filter((match) =>
    matchesText([match.homeName, match.awayName, match.seasonName], q),
  );

  const searchedOpponents = opponents
    .filter((row) => matchesText([row.name], q))
    .sort((a, b) => {
      const by =
        sort === "name"
          ? a.name.localeCompare(b.name)
          : (a[sort as keyof typeof a] as number) -
              (b[sort as keyof typeof b] as number) || a.played - b.played;
      return ascending ? by : -by;
    });

  return (
    <UrlTabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="squad">Squad ({squad.length})</TabsTrigger>
          <TabsTrigger value="fixtures">Fixtures</TabsTrigger>
          <TabsTrigger value="results">This season</TabsTrigger>
          {/*
            A club whose every match is this season still has a history worth
            opening once its squad is on record — which is the case for every
            club in a league that re-drafts each year.
          */}
          {hasHistory ? (
            <TabsTrigger value="history">
              History{past.length > 0 ? ` (${past.length})` : ""}
            </TabsTrigger>
          ) : null}
          {opponents.length > 0 ? (
            <TabsTrigger value="opponents">Opponents ({opponents.length})</TabsTrigger>
          ) : null}
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-4">
          <HonoursStrip honours={honours} />
          {team.bio ? (
            <p className="whitespace-pre-line text-fg-body">{team.bio}</p>
          ) : (
            <p className="text-fg-muted">No club bio yet.</p>
          )}
          <SocialRow socials={team.socials} />
        </TabsContent>

        <TabsContent value="squad">
          <SquadPanel squad={squad} shownSquad={shownSquad} squadQuery={squadQuery} />
        </TabsContent>

        <TabsContent value="fixtures">
          <MatchList matches={fixtures} empty="No upcoming fixtures." />
        </TabsContent>

        <TabsContent value="results">
          <MatchList
            matches={results}
            empty={
              past.length > 0
                ? "Nothing this season yet — the History tab has everything before it."
                : "No results yet."
            }
          />
        </TabsContent>

        {hasHistory ? (
          <TabsContent value="history" className="flex flex-col gap-6">
            <HistoryPanel history={history} seasonSquads={seasonSquads} searchedMatches={searchedMatches} allMatches={allMatches} q={q} />
          </TabsContent>
        ) : null}

        {opponents.length > 0 ? (
          <TabsContent value="opponents" className="flex flex-col gap-3">
            <OpponentsPanel team={team} searchedOpponents={searchedOpponents} />
          </TabsContent>
        ) : null}
      </UrlTabs>
  );
}

