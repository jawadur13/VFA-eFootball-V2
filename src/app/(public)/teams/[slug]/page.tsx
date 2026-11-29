import { ScreenTitle } from "@/components/app-shell/screen-title";
import { getFriendlyData } from "@/server/public/friendlies";
import { ScopeSwitch } from "@/components/public/scope-switch";
import { FriendlyCard } from "@/components/public/friendly-card";
import {
  addTally, friendlyOpponents, friendlyTally, involving, mergeOpponents, splitFriendlies, type Scope,
} from "@/lib/friendlies";
import type { Tally } from "@/lib/head-to-head";
import { PageContainer } from "@/components/ui/page-container";
import { Breadcrumbs } from "@/components/web-shell/breadcrumbs";
import { HistoryPanel, OpponentsPanel, SquadPanel } from "./team-panels";
import { OverviewPanel } from "./overview-panel";
import { getClubTopScorer } from "@/server/public/stats";
import { atLeastOne } from "@/lib/static-params";
import { JsonLd } from "@/components/json-ld";
import { sportsTeam } from "@/lib/structured-data";
import { listTeams } from "@/server/public/teams";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/public/list-skeleton";
import { notFound, redirect } from "next/navigation";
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
import { EmptyState } from "@/components/public/empty-state";
import { socialLinks } from "@/lib/socials";
import { Badge } from "@/components/ui/badge";
import { ProfileCard, ProfileLayout } from "@/components/public/profile-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { defaultTeamTab, resolveTeamTab, visibleTeamTabs } from "./history.logic";
import { OG_BASE } from "@/lib/og";
import { appIcon } from "@/lib/app-icon";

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
    icons: { icon: team?.logo_url ?? appIcon("icon.png") },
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
    tab?: string;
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
  const [history, pastManagers, friendlyData] = await Promise.all([
    getClubHistory(team.id),
    getClubManagers(team.id),
    getFriendlyData(),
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

  /*
    Friendlies count in the club's record by default, like any match (0057);
    the switch above the tiles shows official or friendly only.
  */
  const friendly = friendlyTally(friendlyData.friendlies, team.id);
  const records: Record<Scope, Tally> = {
    all: addTally(history.allTime, friendly),
    official: history.allTime,
    friendly,
  };
  const record = withRate(records.all);
  const campaigns = history.seasons.length;
  const recordTiles = (t: Tally, scope: string) => {
    const r = withRate(t);
    return r.played > 0 ? (
      <div className="flex flex-col gap-2">
        <span className="text-small text-fg-subtle">{scope}</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile label="Played" value={r.played} />
          <StatTile label="Won" value={r.won} />
          <StatTile label="Drawn" value={r.drawn} />
          <StatTile label="Lost" value={r.lost} />
          <StatTile label="Scored" value={r.goalsFor} />
          <StatTile label="Conceded" value={r.goalsAgainst} />
          <StatTile label="Win rate" value={`${r.winRate.toFixed(0)}%`} />
        </div>
      </div>
    ) : (
      <p className="text-body text-fg-muted">Nothing played here yet.</p>
    );
  };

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
        <ProfileLayout
          aside={
            <ProfileCard
              media={<TeamCrest name={team.name} logoUrl={team.logo_url} size={72} />}
              title={team.name}
              meta={
                <>
                  <span>Code {team.short_name}</span>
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
              facts={
                record.played > 0
                  ? [
                      { label: "Played", value: record.played },
                      { label: "Won", value: record.won },
                      { label: "Drawn", value: record.drawn },
                      { label: "Lost", value: record.lost },
                      { label: "Scored", value: record.goalsFor },
                      { label: "Conceded", value: record.goalsAgainst },
                      { label: "Win rate", value: `${record.winRate.toFixed(0)}%` },
                    ]
                  : undefined
              }
            />
          }
        >
          {/*
            Counted from matches, not summed from tables — a knockout stage has no
            table, so a sum of tables would lose every cup run the club ever had.
            From `lg` the side card carries the same figures, so the tiles step aside.
          */}
          {record.played > 0 ? (
            <section className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-subtitle font-display text-fg">All-time record</h2>
                <span className="text-small text-fg-subtle">
                  {`${campaigns} campaign${campaigns === 1 ? "" : "s"}`}
                </span>
              </div>
              <ScopeSwitch
                label="Matches counted in the record"
                views={{
                  all: recordTiles(records.all, "All competitions and friendlies"),
                  official: recordTiles(records.official, "All competitions"),
                  friendly: recordTiles(records.friendly, "Friendlies only"),
                }}
              />
            </section>
          ) : null}

          <Suspense fallback={<div className="min-h-[70dvh] web:min-h-dvh"><ListSkeleton variant="rows" rows={6} /></div>}>
            <TeamTabs team={team} season={season} searchParams={searchParams} />
          </Suspense>
        </ProfileLayout>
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
  const [squad, matches, honours, history, allMatches, seasonSquads, topScorer, friendlyData] =
    await Promise.all([
      getSquad(team.id),
      season ? getTeamMatches(team.id, season.id) : Promise.resolve([]),
      getTeamHonours(team.id),
      getClubHistory(team.id),
      getTeamMatchesAllTime(team.id),
      getClubSeasonSquads(team.id),
      getClubTopScorer(team.id),
      getFriendlyData(),
    ]);
  const myFriendlies = involving(friendlyData.friendlies, team.id);
  const friendlyLists = splitFriendlies(myFriendlies);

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
  const officialOpponents = byOpponent(allMatches as SidedMatch[], team.id);
  const friendlyOpp = friendlyOpponents(friendlyData.friendlies, team.id);
  // All (friendlies counted, as any match), and the two kinds apart.
  const opponents = mergeOpponents(officialOpponents, friendlyOpp);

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

  const searchOpponents = (rows: typeof opponents) =>
    rows
      .filter((row) => matchesText([row.name], q))
      .sort((a, b) => {
        const by =
          sort === "name"
            ? a.name.localeCompare(b.name)
            : (a[sort as keyof typeof a] as number) -
                (b[sort as keyof typeof b] as number) || a.played - b.played;
        return ascending ? by : -by;
      });

  const visible = visibleTeamTabs({
    squad: squad.length,
    fixtures: fixtures.length,
    hasHistory,
    opponents: opponents.length,
    friendlies: myFriendlies.length,
  });
  const defaultTab = defaultTeamTab({ seasonMatches: matches.length, hasHistory });
  const hasOverview = Boolean(allMatches.length > 0 || honours.length > 0 || team.bio || socialLinks(team.socials).length > 0);

  // A link to a tab that is hidden (an empty squad, no fixtures) opens the default tab.
  if (query.tab && resolveTeamTab(query.tab, visible, defaultTab) !== query.tab) {
    const rest = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (key !== "tab" && typeof value === "string") rest.set(key, value);
    }
    redirect(`/teams/${team.slug}${rest.size ? `?${rest}` : ""}`);
  }

  return (
    <UrlTabs defaultValue={defaultTab} className="group/tabs">
      <TabsList>
        <TabsTrigger value="overview">Overview</TabsTrigger>
        {visible.includes("squad") ? (
          <TabsTrigger value="squad">Squad ({squad.length})</TabsTrigger>
        ) : null}
        {visible.includes("fixtures") ? <TabsTrigger value="fixtures">Fixtures</TabsTrigger> : null}
        <TabsTrigger value="results">This season</TabsTrigger>
        {hasHistory ? (
          <TabsTrigger value="history">
            History{past.length > 0 ? ` (${past.length})` : ""}
          </TabsTrigger>
        ) : null}
        {opponents.length > 0 ? (
          <TabsTrigger value="opponents">Opponents ({opponents.length})</TabsTrigger>
        ) : null}
        {myFriendlies.length > 0 ? (
          <TabsTrigger value="friendlies">Friendlies ({myFriendlies.length})</TabsTrigger>
        ) : null}
      </TabsList>

      {/* Shown the instant a tab is tapped, while the next one is fetched. */}
      <div aria-hidden="true" className="hidden flex-col gap-2 group-aria-busy/tabs:flex">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-14 w-full rounded-xl" />
        ))}
      </div>

      <TabsContent value="overview" className="flex flex-col gap-4 group-aria-busy/tabs:hidden">
        <HonoursStrip honours={honours} />
        <OverviewPanel
          teamId={team.id}
          teamSlug={team.slug}
          matches={allMatches}
          seasons={history.seasons}
          topScorer={topScorer}
          opponentCount={opponents.length}
        />
        {team.bio ? <p className="max-w-prose whitespace-pre-line text-fg-body">{team.bio}</p> : null}
        <SocialRow socials={team.socials} />
        {!hasOverview ? (
          <EmptyState>
            Nothing to show here yet. Results and history are in the other tabs.
          </EmptyState>
        ) : null}
      </TabsContent>

      <TabsContent value="squad" className="group-aria-busy/tabs:hidden">
        <SquadPanel squad={squad} shownSquad={shownSquad} squadQuery={squadQuery} position={position} />
      </TabsContent>

      <TabsContent value="fixtures" className="group-aria-busy/tabs:hidden">
        <MatchList matches={fixtures} empty="No upcoming fixtures." contextClub={team.id} />
      </TabsContent>

      <TabsContent value="results" className="group-aria-busy/tabs:hidden">
        <MatchList
          matches={results}
          contextClub={team.id}
          empty={
            past.length > 0
              ? "Nothing this season yet — the History tab has everything before it."
              : "No results yet."
          }
        />
      </TabsContent>

      {hasHistory ? (
        <TabsContent value="history" className="flex flex-col gap-6 group-aria-busy/tabs:hidden">
          <HistoryPanel
            teamId={team.id}
            history={history}
            seasonSquads={seasonSquads}
            searchedMatches={searchedMatches}
            allMatches={allMatches}
            q={q}
          />
        </TabsContent>
      ) : null}

      {opponents.length > 0 ? (
        <TabsContent value="opponents" className="flex flex-col gap-3 group-aria-busy/tabs:hidden">
          <ScopeSwitch
            label="Matches counted against each club"
            views={{
              all: <OpponentsPanel team={team} searchedOpponents={searchOpponents(opponents)} total={opponents.length} q={q} />,
              official: <OpponentsPanel team={team} searchedOpponents={searchOpponents(officialOpponents)} total={officialOpponents.length} q={q} />,
              friendly: <OpponentsPanel team={team} searchedOpponents={searchOpponents(friendlyOpp)} total={friendlyOpp.length} q={q} />,
            }}
          />
        </TabsContent>
      ) : null}

      {myFriendlies.length > 0 ? (
        <TabsContent value="friendlies" className="flex flex-col gap-6 group-aria-busy/tabs:hidden">
          {friendlyLists.upcoming.length ? (
            <section className="flex flex-col gap-3">
              <h3 className="text-subtitle font-display text-fg">Coming up</h3>
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {friendlyLists.upcoming.map((f) => <li key={f.id} className="min-w-0"><FriendlyCard friendly={f} /></li>)}
              </ul>
            </section>
          ) : null}
          {friendlyLists.results.length ? (
            <section className="flex flex-col gap-3">
              <h3 className="text-subtitle font-display text-fg">Results</h3>
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {friendlyLists.results.map((f) => <li key={f.id} className="min-w-0"><FriendlyCard friendly={f} /></li>)}
              </ul>
            </section>
          ) : null}
        </TabsContent>
      ) : null}
    </UrlTabs>
  );
}

/** A tally with its goal difference and win rate, as the record tiles show it. */
function withRate(t: Tally) {
  return { ...t, goalDiff: t.goalsFor - t.goalsAgainst, winRate: t.played ? (t.won / t.played) * 100 : 0 };
}
