import { createClient } from "@/utils/supabase/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TeamDialog } from "./team-dialog";
import { DeleteButton } from "@/components/delete-button";
import { deleteTeam } from "./actions";

export const metadata = { title: "Teams — VFA Admin" };

export default async function AdminTeamsPage() {
  const supabase = await createClient();
  const { data: teams } = await supabase
    .from("teams")
    .select("id, name, short_name, founded, bio, manager_id")
    .order("name");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-fg">Teams</h1>
          <p className="text-sm text-fg-muted">
            {teams?.length ?? 0} team{teams?.length === 1 ? "" : "s"}
          </p>
        </div>
        <TeamDialog />
      </div>

      <div className="rounded-lg border border-border bg-bg-elev">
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
                    {team.name}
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
                      <DeleteButton
                        action={deleteTeam}
                        id={team.id}
                        label={team.name}
                        description="Deleting a team also removes its players and roster entries."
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
