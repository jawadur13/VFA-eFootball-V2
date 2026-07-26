import { createClient } from "@/utils/supabase/server";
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
import { DeleteButton } from "@/components/delete-button";
import { deletePlayer } from "./actions";

export const metadata = { title: "Players — VFA Admin" };

export default async function AdminPlayersPage({
  searchParams,
}: {
  searchParams: Promise<{ team?: string }>;
}) {
  const { team: teamFilter } = await searchParams;
  const supabase = await createClient();

  const { data: teams } = await supabase
    .from("teams")
    .select("id, name")
    .order("name");

  let query = supabase
    .from("players")
    .select("id, team_id, name, position, jersey_no, rating, teams(name)")
    .order("name");

  if (teamFilter) query = query.eq("team_id", teamFilter);

  const { data: players } = await query;
  const teamOptions = teams ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-fg">Players</h1>
          <p className="text-sm text-fg-muted">
            {players?.length ?? 0} player{players?.length === 1 ? "" : "s"}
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
        <div className="rounded-lg border border-border bg-bg-elev">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Pos</TableHead>
                <TableHead>Team</TableHead>
                <TableHead>Rating</TableHead>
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
                    <TableCell className="text-fg-muted tnum">
                      {p.rating ?? "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <PlayerDialog
                          teams={teamOptions}
                          player={{
                            id: p.id,
                            team_id: p.team_id,
                            name: p.name,
                            position: p.position,
                            jersey_no: p.jersey_no,
                            rating: p.rating,
                          }}
                        />
                        <DeleteButton
                          action={deletePlayer}
                          id={p.id}
                          label={p.name}
                        />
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
    </div>
  );
}
