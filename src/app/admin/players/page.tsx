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

export const metadata = { title: "Players — VFA Admin" };

/** Several hundred players across the league; a page is 50 of them. */
const PER_PAGE = 50;

export default async function AdminPlayersPage({
  searchParams,
}: {
  searchParams: Promise<{ team?: string; page?: string }>;
}) {
  const { team: teamFilter, page: pageParam } = await searchParams;
  const page = parsePage(pageParam);
  const actor = await requireAdmin();
  if (!can(actor, "players.manage")) return <NoAccess capability="players.manage" />;
  const supabase = await authedClient();

  const { data: teams } = await supabase
    .from("teams")
    .select("id, name")
    .order("name");

  let query = supabase
    .from("players")
    .select("id, team_id, name, position, jersey_no, status, photo_url, teams(name)")
    .eq("status", "active")
    .order("name");

  if (teamFilter) query = query.eq("team_id", teamFilter);

  // One more than we show, so the next-page link needs no second query.
  query = query.range((page - 1) * PER_PAGE, page * PER_PAGE);

  const { data: rows } = await query;
  const players = (rows ?? []).slice(0, PER_PAGE);
  const hasMore = (rows ?? []).length > PER_PAGE;
  const teamOptions = teams ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-fg">Players</h1>
          <p className="text-sm text-fg-muted">
            {players.length} player{players.length === 1 ? "" : "s"} on this page
          </p>
        </div>
        <div className="flex items-center gap-2">
          <TeamFilter teams={teamOptions} />
          <PlayerDialog teams={teamOptions} defaultTeamId={teamFilter} />
        </div>
      </div>

      {teamOptions.length === 0 ? (
        <p className="rounded-lg border border-border bg-bg-elev p-6 text-sm text-fg-muted">
          Create a team first — players must belong to a team.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-bg-elev">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Pos</TableHead>
                <TableHead>Team</TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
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
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{p.position}</Badge>
                    </TableCell>
                    <TableCell className="text-fg-muted">
                      {p.teams?.name ?? "—"}
                    </TableCell>
                    <TableCell>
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
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-fg-muted"
                  >
                    No players{teamFilter ? " for this team" : ""} yet.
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
