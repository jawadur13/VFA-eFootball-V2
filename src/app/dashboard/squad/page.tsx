import { getManagerContext, getManagerSquad } from "@/server/manager";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "Squad — VFA Manager" };

export default async function DashboardSquadPage() {
  const { team } = await getManagerContext();

  if (!team) {
    return (
      <p className="text-fg-muted">
        You do not have a club assigned yet. An admin will link your account to one
        shortly.
      </p>
    );
  }

  const squad = await getManagerSquad(team.id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-fg">Squad</h1>
        <p className="text-sm text-fg-muted">
          {squad.length} player{squad.length === 1 ? "" : "s"} — read only. Ask an
          admin to add, remove or edit anyone.
        </p>
      </div>

      {squad.length === 0 ? (
        <EmptyState>No players on your roster yet.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-bg-elev">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Player</TableHead>
                <TableHead className="w-16">Pos</TableHead>
                <TableHead className="w-20 text-center">Rating</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {squad.map((player) => (
                <TableRow key={player.id}>
                  <TableCell className="tnum text-fg-muted">
                    {player.jerseyNo ?? "—"}
                  </TableCell>
                  <TableCell className="font-medium text-fg">{player.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{player.position}</Badge>
                  </TableCell>
                  <TableCell className="tnum text-center text-fg-muted">
                    {player.rating ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
