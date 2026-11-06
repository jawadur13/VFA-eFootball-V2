import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PlayerDialog } from "./player-dialog";
import { TeamFilter } from "./team-filter";
import { RosterActions } from "./roster-actions";
import { Pagination, parsePage } from "@/components/public/pagination";
import { PageHeader } from "@/components/ui/page-header";
import {
  FilterBar,
  FilterSelect,
  SearchInput,
  SortHeader,
} from "@/components/ui/filters";
import { EmptyState } from "@/components/public/empty-state";
import { likePattern, parseListParams } from "@/lib/list-params";
import { suggestDuplicates } from "@/server/admin/players";
import { ReleaseAllDialog, MergeDialog } from "./draft-controls";

export const metadata = { title: "Players — VFA Admin" };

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
  const { q, sort, ascending } = parseListParams(raw, { sortable: SORTABLE });
  const actor = await requireAdmin();
  if (!can(actor, "players.manage")) return <NoAccess capability="players.manage" />;
  const supabase = await authedClient();

  const { data: teams } = await supabase
    .from("teams")
    .select("id, name, status")
    .order("name");

  // Two counts and a list of likely duplicates: what the draft needs to know
  // before it starts, and the repair for what a previous one left behind.
  const [{ count: signed }, duplicates] = await Promise.all([
    supabase
      .from("players")
      .select("id", { count: "exact", head: true })
      .not("team_id", "is", null),
    suggestDuplicates(8),
  ]);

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
    );

  const squad = raw.squad;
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

  const { data: rows } = await query;
  const players = (rows ?? []).slice(0, PER_PAGE);
  const hasMore = (rows ?? []).length > PER_PAGE;
  const teamOptions = teams ?? [];
  const filtered = Boolean(q || teamFilter || position || squad);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Players"
        description={
          <>
            {players.length} player{players.length === 1 ? "" : "s"} on this page
            {filtered ? ", filtered" : ""}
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

      <FilterBar params={["q", "team", "position", "squad"]}>
        <SearchInput placeholder="Search players" />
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
      ) : (
        <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">
                  <SortHeader field="jersey_no">#</SortHeader>
                </TableHead>
                <TableHead>
                  <SortHeader field="name">Name</SortHeader>
                </TableHead>
                <TableHead>
                  <SortHeader field="position">Pos</SortHeader>
                </TableHead>
                <TableHead>Team</TableHead>
                <TableHead className="w-24 sticky right-0 bg-bg-elev shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {players && players.length > 0 ? (
                players.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-fg-muted tnum">
                      {p.jersey_no ?? "—"}
                    </TableCell>
                    <TableCell className="font-medium text-fg">
                      {p.name}
                      {/* Admin-only, and only where two players share a name. */}
                      {p.disambiguator ? (
                        <span className="ml-2 text-small font-normal text-fg-subtle">
                          {p.disambiguator}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{p.position}</Badge>
                    </TableCell>
                    <TableCell className="text-fg-muted">
                      {p.teams?.name ??
                        (p.status === "retired" ? (
                          <Badge variant="outline">Retired</Badge>
                        ) : (
                          <span className="text-fg-subtle">Free agent</span>
                        ))}
                    </TableCell>
                    <TableCell className="sticky right-0 bg-bg-elev shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)]">
                      <div className="flex justify-end gap-1">
                        <PlayerDialog
                          teams={teamOptions}
                          player={{
                            id: p.id,
                            team_id: p.team_id ?? "",
                            name: p.name,
                            position: p.position,
                            jersey_no: p.jersey_no,
                            photo_url: p.photo_url,
                          }}
                        />
                        <RosterActions playerId={p.id} playerName={p.name} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="p-0">
                    <EmptyState>
                      {filtered
                        ? "No player matches those filters. Try a shorter search, or clear them."
                        : "No players yet."}
                    </EmptyState>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination
        basePath="/admin/players"
        page={page}
        hasMore={hasMore}
        params={{ team: teamFilter }}
      />
    </div>
  );
}
