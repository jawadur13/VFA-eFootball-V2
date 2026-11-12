import Link from "next/link";
import { RememberFilters } from "@/components/ui/remember-filters";
import { FloatingBackToTop } from "@/components/ui/back-to-top";
import { PageContainer } from "@/components/ui/page-container";
import { listPlayers, listTeams } from "@/server/public/teams";
import { TeamCrest } from "@/components/public/team-crest";
import { PlayerAvatar } from "@/components/public/player-avatar";
import { LeaderRow } from "@/components/ui/stat";
import { Surface } from "@/components/ui/surface";
import { getCurrentSeason } from "@/server/public/seasons";
import { getLeaderboard } from "@/server/public/stats";
import {
  FREE_AGENT_VALUE,
  chooseDirectoryView,
  onlyFreeAgents,
  onlyWithClub,
} from "./directory-view";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import {
  FilterBar,
  FilterSelect,
  SearchInput,
  SortSelect,
} from "@/components/ui/filters";
import { Pagination, parsePage } from "@/components/public/pagination";
import { parseListParams } from "@/lib/list-params";
import {
  DIRECTORY_SORT,
  filterDirectory,
  orderDirectory,
} from "@/lib/directory";
import { PositionChips } from "./position-chips";
import { OG_BASE, DEFAULT_OG_IMAGE } from "@/lib/og";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = {
  title: "Players",
  description: "Every player in the association, by club and position.",
  openGraph: {
    ...OG_BASE,
    title: "Players — VFA",
    description: "Every player in the association, by club and position.",
    images: [DEFAULT_OG_IMAGE],
  },
};

/** 338 players in Season 8. Fifty is a screen you can read to the bottom of. */
const PER_PAGE = 50;

/**
 * The player directory.
 *
 * `/players/<id>` has existed all along and there was no list leading to it:
 * to reach a player you had to know their club and go through its squad tab,
 * or know their name and type it into search. Fine if you know what you are
 * looking for, useless for looking.
 *
 * Ordered and paged in the page rather than the database, for the reason
 * `/admin/matches` is: the useful order is by club, and PostgREST cannot order
 * parent rows by a joined column. 338 short rows is a cheap read; the win is
 * that the page renders fifty.
 */
export default async function PlayersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    club?: string;
    position?: string;
    sort?: string;
    dir?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const { q, sort, dir, ascending } = parseListParams(params, {
    sortable: DIRECTORY_SORT,
  });
  const page = parsePage(params.page);

  const [all, clubs] = await Promise.all([listPlayers(), listTeams()]);

  const explicit = Boolean(q || params.club || params.position);
  const view = chooseDirectoryView(all, explicit);

  // Before anyone searches: the current squads. Free agents are a club filter
  // away ("Free agents"), never the first thing on the page.
  const freeOnly = params.club === FREE_AGENT_VALUE;
  const pool = freeOnly ? onlyFreeAgents(all) : view === "squads" ? onlyWithClub(all) : all;
  const matching = filterDirectory(pool, {
    q,
    club: freeOnly ? undefined : params.club,
    position: params.position,
  });

  // No squads at all (between auctions): the season's top scorers lead instead.
  const season = view === "scorers" ? await getCurrentSeason() : null;
  const scorers = season
    ? (await getLeaderboard({ seasonId: season.id, metric: "goals", limit: 10 })).filter(
        (row) => row.goals > 0,
      )
    : [];
  // With no squads to group by, the default order is by name: "by club" would
  // fall back to position order and open on a run of free-agent goalkeepers.
  const order = view === "scorers" && !params.sort ? "name" : sort;
  const players = orderDirectory(
    matching,
    order as (typeof DIRECTORY_SORT)[number],
    ascending,
  );

  const from = (page - 1) * PER_PAGE;
  const shown = players.slice(from, from + PER_PAGE);
  const hasMore = players.length > from + PER_PAGE;

  const filtered = explicit;

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-4 sm:gap-6">
        <PageHeader
          title="Players"
          description={
            // Phones go straight to the list; the count is in the filter bar's sheet context.
            <span className="max-sm:hidden">
              {filtered
                ? `${players.length} of ${all.length} players.`
                : view === "squads"
                  ? `${players.length} players on current squads. Search to include free agents.`
                  : `Every player in the association — ${all.length} of them.`}
            </span>
          }
        />

        <FilterBar params={["q", "club", "position", "sort", "dir"]} search={<SearchInput placeholder="Search players or clubs" />}>
          <FilterSelect
            param="club"
            allLabel="All clubs"
            label="Club"
            // Only clubs with a squad. The archive's inactive clubs have no
            // players on record, so offering them is offering an empty list.
            options={[
              ...clubs
                .filter((club) => !club.retired)
                .map((club) => ({ value: club.slug, label: club.name })),
              { value: FREE_AGENT_VALUE, label: "Free agents" },
            ]}
            className="sm:w-56"
          />
          <SortSelect
            options={[
              { value: "club", label: "By club" },
              { value: "name", label: "By name" },
              { value: "position", label: "By position" },
              { value: "number", label: "By shirt number" },
            ]}
          />
        </FilterBar>
        <PositionChips current={params.position ?? null} />

        {/* Hidden while remembered filters are being put back (RememberFilters). */}
        <div data-filter-results="" className="flex flex-col gap-4 sm:gap-6">
          <RememberFilters id="players" keys={["club", "position", "sort", "dir"]} />

          {scorers.length > 0 && page === 1 ? (
            <section className="flex flex-col gap-3">
              <h2 className="text-subtitle font-display text-fg">Top scorers</h2>
              <Surface pad="sm">
                <ul>
                  {scorers.map((row, index) => (
                    <li key={row.playerId} className={index >= 5 ? "max-sm:hidden" : undefined}>
                      <LeaderRow
                        rank={index + 1}
                        name={row.playerName}
                        club={{ name: row.teamName, logoUrl: row.teamLogo }}
                        value={row.goals}
                        valueLabel="goals"
                        href={`/players/${row.playerId}`}
                      />
                    </li>
                  ))}
                </ul>
              </Surface>
              <h2 className="text-subtitle font-display text-fg">Everyone</h2>
            </section>
          ) : null}

          {players.length === 0 && q && all.length > 0 ? (
            <SearchNoMatches
              query={q}
              noun="players"
              filtered={Boolean(params.club || params.position)}
            />
          ) : shown.length === 0 ? (
            <EmptyState>
              {page > 1
                ? "Nothing on this page. Go back to the first one."
                : params.club || params.position
                  ? "No player matches those filters."
                  : "No players yet. They appear here as squads are built."}
            </EmptyState>
          ) : (
            <>
              {players.length > PER_PAGE ? (
                <p className="text-small text-fg-subtle">
                  Showing {from + 1}–{Math.min(from + PER_PAGE, players.length)} of{" "}
                  {players.length}.
                </p>
              ) : null}

              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {shown.map((player) => (
                  <li key={player.id}>
                    <Link
                      data-slot="player-card"
                      href={`/players/${player.id}`}
                      className="flex min-h-16 items-center gap-3 rounded-xl bg-bg-elev p-3 pr-4 shadow-e1 transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <PlayerAvatar
                        name={player.name}
                        photoUrl={player.photoUrl}
                        jerseyNo={player.jerseyNo}
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="flex items-center gap-2 font-medium text-fg">
                          <span className="truncate">{player.name}</span>
                          <Badge variant="outline" className="shrink-0">
                            {player.position}
                          </Badge>
                        </span>
                        {player.clubName ? (
                          <span className="flex min-w-0 items-center gap-1.5 text-body text-fg-muted">
                            <TeamCrest name={player.clubName} logoUrl={player.clubLogo} size={18} />
                            <span className="truncate">{player.clubName}</span>
                          </span>
                        ) : (
                          <span className="text-body text-fg-subtle">Free agent</span>
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          <Pagination
            basePath="/players"
            page={page}
            hasMore={hasMore}
            params={{
              q: q || undefined,
              club: params.club,
              position: params.position,
              sort: sort === DIRECTORY_SORT[0] ? undefined : sort,
              dir: dir === "asc" ? undefined : dir,
            }}
          />
        </div>
      </div>
      <FloatingBackToTop />
    </PageContainer>
  );
}
