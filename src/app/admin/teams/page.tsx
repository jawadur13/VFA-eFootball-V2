import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TeamDialog } from "./team-dialog";
import { StatusToggle } from "@/components/admin/status-toggle";
import { setTeamStatus } from "./actions";

export const metadata = { title: "Teams — VFA Admin" };

export default async function AdminTeamsPage() {
  const actor = await requireAdmin();
  if (!can(actor, "teams.manage")) return <NoAccess capability="teams.manage" />;
  const supabase = await authedClient();
  const { data: teams } = await supabase
    .from("teams")
    .select("id, name, short_name, founded, bio, manager_id, status, logo_url")
    .order("name");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-fg">Teams</h1>
          <p className="text-sm text-fg-muted">
            {teams?.length ?? 0} team{teams?.length === 1 ? "" : "s"}
          </p>
        </div>
        <TeamDialog />
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-bg-elev">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Short</TableHead>
              <TableHead>Manager</TableHead>
              <TableHead className="w-24 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {teams && teams.length > 0 ? (
              teams.map((team) => (
                <TableRow key={team.id}>
                  <TableCell className="font-medium text-fg">
                    <span className="flex items-center gap-2">
                      {team.name}
                      {team.status === "retired" ? (
                        <Badge variant="outline">Retired</Badge>
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell className="text-fg-muted">
                    {team.short_name}
                  </TableCell>
                  <TableCell className="text-fg-muted">
                    {team.manager_id ? "Assigned" : "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <TeamDialog team={team} />
                      <StatusToggle
                        action={setTeamStatus}
                        id={team.id}
                        label={team.name}
                        retired={team.status === "retired"}
                        noun="club"
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="py-10 text-center text-fg-muted"
                >
                  No teams yet. Create your first team to get started.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
