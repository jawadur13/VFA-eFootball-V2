import { createClient } from "@/utils/supabase/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ManagerDialog } from "./manager-dialog";
import { DeleteButton } from "@/components/delete-button";
import { deleteManager } from "./actions";

export const metadata = { title: "Managers — VFA Admin" };

export default async function AdminManagersPage() {
  const supabase = await createClient();

  const [{ data: managers }, { data: teams }] = await Promise.all([
    supabase
      .from("managers")
      .select("id, profile_id, name, nickname, bio, teams(id, name)")
      .order("name"),
    supabase.from("teams").select("id, name").order("name"),
  ]);

  const teamOptions = teams ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-fg">Managers</h1>
          <p className="text-sm text-fg-muted">
            {managers?.length ?? 0} manager
            {managers?.length === 1 ? "" : "s"}
          </p>
        </div>
        <ManagerDialog teams={teamOptions} />
      </div>

      <div className="rounded-lg border border-border bg-bg-elev">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Nickname</TableHead>
              <TableHead>Team</TableHead>
              <TableHead className="w-24 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {managers && managers.length > 0 ? (
              managers.map((manager) => {
                const team = Array.isArray(manager.teams)
                  ? manager.teams[0]
                  : manager.teams;
                return (
                  <TableRow key={manager.id}>
                    <TableCell className="font-medium text-fg">
                      {manager.name}
                    </TableCell>
                    <TableCell className="text-fg-muted">
                      {manager.nickname ?? "—"}
                    </TableCell>
                    <TableCell className="text-fg-muted">
                      {team?.name ?? "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <ManagerDialog
                          teams={teamOptions}
                          manager={{
                            id: manager.id,
                            profile_id: manager.profile_id,
                            name: manager.name,
                            nickname: manager.nickname,
                            bio: manager.bio,
                            team_id: team?.id ?? null,
                          }}
                        />
                        <DeleteButton
                          action={deleteManager}
                          id={manager.profile_id}
                          label={manager.name}
                          description="This removes the manager's login account and frees their team."
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="py-10 text-center text-fg-muted"
                >
                  No managers yet. Create one to give a team owner a login.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
