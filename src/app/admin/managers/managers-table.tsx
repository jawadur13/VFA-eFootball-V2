import { Badge } from "@/components/ui/badge";
import { ResponsiveTable, type Column } from "@/components/ui/responsive-table";
import type { SortState } from "@/components/ui/responsive-table.logic";
import { SortHeader } from "@/components/ui/filters";
import { StatusToggle } from "@/components/admin/status-toggle";
import { ListCard } from "@/components/admin/list-card";
import { ManagerDialog } from "./manager-dialog";
import { setManagerStatus } from "./actions";

type TeamOption = { id: string; name: string; status?: string };

export type ManagerRow = {
  id: string;
  name: string;
  nickname: string | null;
  bio: string | null;
  status: string;
  photo_url: string | null;
  team: { id: string; name: string } | null;
};

function Actions({ manager, teams }: { manager: ManagerRow; teams: TeamOption[] }) {
  return (
    <>
      <ManagerDialog
        teams={teams}
        manager={{
          id: manager.id,
          name: manager.name,
          nickname: manager.nickname,
          bio: manager.bio,
          team_id: manager.team?.id ?? null,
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
    </>
  );
}

const retired = (manager: ManagerRow) =>
  manager.status === "retired" ? <Badge variant="outline">Retired</Badge> : null;

export function ManagersTable({
  managers,
  teams,
  filtered,
  sort,
}: {
  managers: ManagerRow[];
  teams: TeamOption[];
  filtered: boolean;
  sort?: SortState;
}) {
  const columns: Column<ManagerRow>[] = [
    {
      key: "name",
      priority: 1,
      header: <SortHeader field="name">Name</SortHeader>,
      cell: (manager) => (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium whitespace-normal text-fg">
          {manager.name}
          {retired(manager)}
        </span>
      ),
    },
    {
      key: "nickname",
      priority: 3,
      header: <SortHeader field="nickname">Nickname</SortHeader>,
      cell: (manager) => <span className="text-fg-muted">{manager.nickname ?? "—"}</span>,
    },
    {
      key: "team",
      priority: 2,
      header: "Team",
      cell: (manager) => <span className="text-fg-muted">{manager.team?.name ?? "—"}</span>,
    },
    {
      key: "actions",
      priority: 1,
      align: "right",
      header: "Actions",
      cell: (manager) => (
        <div className="flex justify-end gap-1">
          <Actions manager={manager} teams={teams} />
        </div>
      ),
    },
  ];

  return (
    <ResponsiveTable
      caption="Managers"
      columns={columns}
      rows={managers}
      rowKey={(manager) => manager.id}
      sort={sort}
      cardBreakpoint="md"
      emptyText={
        filtered
          ? "No manager matches that. Try a shorter search, or clear the filters."
          : "No managers yet. Create one to give a team owner a login."
      }
      renderCard={(manager) => (
        <ListCard
          title={manager.name}
          badge={retired(manager)}
          meta={[manager.nickname, manager.team?.name ?? "No team"].filter(Boolean).join(" · ")}
          actions={<Actions manager={manager} teams={teams} />}
        />
      )}
    />
  );
}
