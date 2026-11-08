import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ResponsiveTable, type Column } from "@/components/ui/responsive-table";
import type { SortState } from "@/components/ui/responsive-table.logic";
import { SortHeader } from "@/components/ui/filters";
import { StatusToggle } from "@/components/admin/status-toggle";
import { ListCard } from "@/components/admin/list-card";
import { TeamDialog } from "./team-dialog";
import { setTeamStatus } from "./actions";

export type TeamRow = {
  id: string;
  name: string;
  short_name: string;
  founded: string | null;
  bio: string | null;
  manager_id: string | null;
  status: string;
  logo_url: string | null;
};

function Actions({ team }: { team: TeamRow }) {
  return (
    <>
      {/* Where a season actually starts. */}
      <Button asChild variant="ghost" size="sm">
        <Link href={`/admin/teams/${team.id}/squad`} aria-label={`Squad of ${team.name}`}>
          Squad
        </Link>
      </Button>
      <TeamDialog team={team} />
      <StatusToggle
        action={setTeamStatus}
        id={team.id}
        label={team.name}
        retired={team.status === "retired"}
        noun="club"
        words="deactivate"
      />
    </>
  );
}

const inactive = (team: TeamRow) =>
  team.status === "retired" ? <Badge variant="outline">Inactive</Badge> : null;

const COLUMNS: Column<TeamRow>[] = [
  {
    key: "name",
    priority: 1,
    header: <SortHeader field="name">Name</SortHeader>,
    cell: (team) => (
      // Wraps, so a long club name never pushes the actions out of view.
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium whitespace-normal text-fg">
        {team.name}
        {inactive(team)}
      </span>
    ),
  },
  {
    key: "short_name",
    priority: 2,
    header: <SortHeader field="short_name">Short</SortHeader>,
    cell: (team) => <span className="text-fg-muted">{team.short_name}</span>,
  },
  {
    key: "manager",
    priority: 3,
    header: "Manager",
    cell: (team) => (
      <span className="text-fg-muted">{team.manager_id ? "Assigned" : "—"}</span>
    ),
  },
  {
    key: "actions",
    priority: 1,
    align: "right",
    header: "Actions",
    cell: (team) => (
      <div className="flex justify-end gap-1">
        <Actions team={team} />
      </div>
    ),
  },
];

export function TeamsTable({
  teams,
  filtered,
  sort,
}: {
  teams: TeamRow[];
  filtered: boolean;
  sort?: SortState;
}) {
  return (
    <ResponsiveTable
      caption="Teams"
      columns={COLUMNS}
      rows={teams}
      rowKey={(team) => team.id}
      sort={sort}
      cardBreakpoint="md"
      emptyText={
        filtered
          ? "No club matches that. Try a shorter search, or clear the filters."
          : "No teams yet. Create your first team to get started."
      }
      renderCard={(team) => (
        <ListCard
          title={team.name}
          badge={inactive(team)}
          meta={`${team.short_name} · ${team.manager_id ? "Manager assigned" : "No manager"}`}
          actions={<Actions team={team} />}
        />
      )}
    />
  );
}
