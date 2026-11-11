import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { PlayerDialog } from "./player-dialog";
import { PlayersTable } from "./players-table";
import { TeamFilter } from "./team-filter";
import { Pagination, parsePage } from "@/components/public/pagination";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { carryParams, likePattern, parseListParams } from "@/lib/list-params";
import { suggestDuplicates } from "@/server/admin/players";
import { ReleaseAllDialog, MergeDialog } from "./draft-controls";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "Players" };

/** Several hundred players across the league; a page is 50 of them. */
const PER_PAGE = 50;

/**
 * Shirt number sorts by number, not by the string of it — otherwise 10 comes
 * between 1 and 2.
 */
const SORTABLE = ["name", "jersey_no", "position"] as const;

export default async function AdminPlayersPage({
  searchParams,
}: {
  searchParams: Promise<{
    team?: string;
    squad?: string;
    page?: string;
    q?: string;
    position?: string;
    sort?: string;
    dir?: string;
  }>;
}) {
  const raw = await searchParams;
  const { team: teamFilter, page: pageParam } = raw;
  const page = parsePage(pageParam);
  const { q, sort, dir, ascending } = parseListParams(raw, { sortable: SORTABLE });
  const actor = await requireAdmin();
  if (!can(actor, "players.manage")) return <NoAccess capability="players.manage" />;
  const supabase = await authedClient();

  const { data: teams } = await supabase
    .from("teams")
    .select("id, name, status")
    .order("name");

  // Two counts and a list of likely duplicates: what the draft needs to know
  // before it starts, and the repair for what a previous one left behind.
  // `everyone`: every player, free agents and retired included, so an empty
  // search result can tell "nothing matched" from "there is nothing yet".
  const [{ count: signed }, duplicates, { count: everyone }] = await Promise.all([
    supabase
      .from("players")
      .select("id", { count: "exact", head: true })
      .not("team_id", "is", null),
    suggestDuplicates(8),
    supabase.from("players").select("id", { count: "exact", head: true }),
  ]);
  const hasAny = (everyone ?? 0) > 0;

  /*
    Everyone, by default.

    This list used to be `status = 'active'` and nothing else, which hid every
    player the moment a squad was cleared — and clearing squads is how a season
    starts here. The pool is the point: a free agent is a player waiting for
    the next draft, not a player who is gone.
  */
  let query = supabase
    .from("players")
    .select(
      "id, team_id, name, disambiguator, position, jersey_no, status, photo_url, teams(name)",
      // The whole filtered set, not the page: "338 players" in the header.
      { count: "exact" },
    );

  const SQUADS = ["free", "signed", "retired"] as const;
  const squad = SQUADS.find((value) => value === raw.squad);
  if (squad === "free") query = query.is("team_id", null).eq("status", "active");
  else if (squad === "signed") query = query.not("team_id", "is", null);
  else if (squad === "retired") query = query.eq("status", "retired");
  else query = query.eq("status", "active");

  if (teamFilter) query = query.eq("team_id", teamFilter);
  if (q) query = query.ilike("name", likePattern(q));
  const POSITIONS = ["GK", "DF", "MF", "FW"] as const;
  const position = POSITIONS.find((value) => value === raw.position);
  if (position) query = query.eq("position", position);

  // The database orders the whole set, so page 2 continues page 1 rather than
  // being the second fifty of some other ordering.
  query = query.order(sort, { ascending, nullsFirst: false });

  // One more than we show, so the next-page link needs no second query.
  query = query.range((page - 1) * PER_PAGE, page * PER_PAGE);

  const { data: rows, count } = await query;
  const players = (rows ?? []).slice(0, PER_PAGE);
  const hasMore = (rows ?? []).length > PER_PAGE;
  const teamOptions = teams ?? [];
  const filtered = Boolean(q || teamFilter || position || squad);
  const total = count ?? players.length;

  // Every filter, the search and the order, so page 2 is page 2 of *this* list.
  const pageParams = carryParams(
    { q, team: teamFilter, position, squad, sort, dir },
    ["q", "team", "position", "squad", "sort", "dir"],
    { sort: SORTABLE[0], dir: "asc" },
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Players"
        description={
          <>
            {total.toLocaleString("en-GB")} player{total === 1 ? "" : "s"}
            {filtered ? " matching" : ""}
          </>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <MergeDialog />
            <ReleaseAllDialog signed={signed ?? 0} />
            <PlayerDialog teams={teamOptions} defaultTeamId={teamFilter} />
          </div>
        }
      />

      {/*
        Suggestions, never actions. Similarity cannot tell two brothers from
        one man typed twice, so the screen points and the admin decides.
      */}
      {duplicates.length > 0 ? (
        <section className="flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1">
          <h2 className="text-body font-medium text-fg">
            {duplicates.length} pair{duplicates.length === 1 ? "" : "s"} look like the
            same person
          </h2>
          <ul className="flex flex-col gap-1">
            {duplicates.map((pair) => (
              <li
                key={`${pair.a.id}-${pair.b.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-bg-raised px-3 py-2"
              >
                <span className="text-body text-fg-body">
                  {pair.a.name}
                  <span className="mx-2 text-fg-subtle">and</span>
                  {pair.b.name}
                </span>
                <MergeDialog
                  preset={{
                    keep: { id: pair.a.id, name: pair.a.name },
                    merge: { id: pair.b.id, name: pair.b.name },
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <FilterBar params={["q", "team", "position", "squad"]} search={<SearchInput placeholder="Search players" />}>
        <TeamFilter teams={teamOptions} />
        <FilterSelect
          param="squad"
          allLabel="At a club or free"
          label="Squad"
          options={[
            { value: "free", label: "Free agents" },
            { value: "signed", label: "At a club" },
            { value: "retired", label: "Retired" },
          ]}
        />
        <FilterSelect
          param="position"
          allLabel="Any position"
          label="Position"
          options={[
            { value: "GK", label: "Goalkeeper" },
            { value: "DF", label: "Defender" },
            { value: "MF", label: "Midfielder" },
            { value: "FW", label: "Forward" },
          ]}
        />
      </FilterBar>

      {teamOptions.length === 0 ? (
        <p className="rounded-xl bg-bg-elev shadow-e1 p-6 text-body text-fg-muted">
          Create a team first — players must belong to a team.
        </p>
      ) : q && hasAny && players.length === 0 && page === 1 ? (
        <SearchNoMatches query={q} noun="players" filtered={Boolean(teamFilter || position || squad)} />
      ) : (
        <PlayersTable
          players={players}
          teams={teamOptions}
          filtered={filtered && hasAny}
          sort={{ key: sort, dir: ascending ? "asc" : "desc" }}
        />
      )}

      <Pagination
        basePath="/admin/players"
        page={page}
        hasMore={hasMore}
        params={pageParams}
      />
    </div>
  );
}
