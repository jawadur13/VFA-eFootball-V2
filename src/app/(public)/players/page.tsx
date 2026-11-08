import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { listPlayers, listTeams } from "@/server/public/teams";
import { TeamCrest } from "@/components/public/team-crest";
import { ProfilePhoto } from "@/components/public/profile-photo";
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
import { POSITIONS } from "@/lib/squad-order";
import { OG_BASE, DEFAULT_OG_IMAGE } from "@/lib/og";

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

const POSITION_LABEL: Record<string, string> = {
  GK: "Goalkeeper",
  DF: "Defender",
  MF: "Midfielder",
  FW: "Forward",
};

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

  const matching = filterDirectory(all, {
    q,
    club: params.club,
    position: params.position,
  });
  const players = orderDirectory(
    matching,
    sort as (typeof DIRECTORY_SORT)[number],
    ascending,
  );

  const from = (page - 1) * PER_PAGE;
  const shown = players.slice(from, from + PER_PAGE);
  const hasMore = players.length > from + PER_PAGE;

  const filtered = Boolean(q || params.club || params.position);

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Players"
          description={
            filtered
              ? `${players.length} of ${all.length} players.`
              : `Every player in the association — ${all.length} of them.`
          }
        />

        <FilterBar params={["q", "club", "position", "sort", "dir"]} search={<SearchInput placeholder="Search players or clubs" />}>
          <FilterSelect
            param="club"
            allLabel="All clubs"
            label="Club"
            // Only clubs with a squad. The archive's inactive clubs have no
            // players on record, so offering them is offering an empty list.
            options={clubs
              .filter((club) => !club.retired)
              .map((club) => ({ value: club.slug, label: club.name }))}
            className="sm:w-56"
          />
          <FilterSelect
            param="position"
            allLabel="Any position"
            label="Position"
            options={POSITIONS.map((p) => ({
              value: p,
              label: POSITION_LABEL[p] ?? p,
            }))}
            className="sm:w-44"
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

        {shown.length === 0 ? (
          <EmptyState>
            {page > 1
              ? "Nothing on this page. Go back to the first one."
              : filtered
                ? "No player matches that. Try a shorter search, or clear the filters."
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((player) => (
                <Link
                  key={player.id}
                  data-slot="player-card"
                  href={`/players/${player.id}`}
                  className="flex items-center gap-3 rounded-xl bg-bg-elev p-4 shadow-e1 transition-colors hover:bg-bg-hover"
                >
                  <ProfilePhoto
                    src={player.photoUrl}
                    fallback={player.jerseyNo ?? player.name.charAt(0)}
                    size={44}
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
                        <TeamCrest
                          name={player.clubName}
                          logoUrl={player.clubLogo}
                          size={18}
                        />
                        <span className="truncate">{player.clubName}</span>
                      </span>
                    ) : (
                      <span className="text-body text-fg-subtle">Free agent</span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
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
    </PageContainer>
  );
}
