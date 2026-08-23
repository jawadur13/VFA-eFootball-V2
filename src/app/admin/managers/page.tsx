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
import { ManagerDialog } from "./manager-dialog";
import { StatusToggle } from "@/components/admin/status-toggle";
import { setManagerStatus } from "./actions";

export const metadata = { title: "Managers — VFA Admin" };

export default async function AdminManagersPage() {
  const actor = await requireAdmin();
  if (!can(actor, "managers.manage")) return <NoAccess capability="managers.manage" />;
  const supabase = await authedClient();

  const [{ data: managers }, { data: teams }] = await Promise.all([
    supabase
      .from("managers")
      .select("id, profile_id, name, nickname, bio, status, photo_url, teams(id, name)")
      .order("name"),
    supabase.from("teams").select("id, name").order("name"),
  ]);

  const teamOptions = teams ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-fg">Managers</h1>
          <p className="text-sm text-fg-muted">
            {managers?.length ?? 0} manager
            {managers?.length === 1 ? "" : "s"}
          </p>
        </div>
        <ManagerDialog teams={teamOptions} />
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-bg-elev">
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
                      <span className="flex items-center gap-2">
                        {manager.name}
                        {manager.status === "retired" ? (
                          <Badge variant="outline">Retired</Badge>
                        ) : null}
                      </span>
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
                            photo_url: manager.photo_url,
                          }}
                        />
                        <StatusToggle
                          action={setManagerStatus}
                          id={manager.id}
                          label={manager.name}
                          retired={manager.status === "retired"}
                          noun="manager"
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
