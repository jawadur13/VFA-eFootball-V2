import { Badge } from "@/components/ui/badge";
import { ResponsiveTable, type Column } from "@/components/ui/responsive-table";
import type { SortState } from "@/components/ui/responsive-table.logic";
import { SortHeader } from "@/components/ui/filters";
import { ListCard } from "@/components/admin/list-card";
import { PlayerDialog } from "./player-dialog";
import { RosterActions } from "./roster-actions";

type TeamOption = { id: string; name: string; status?: string };

export type PlayerRow = {
  id: string;
  team_id: string | null;
  name: string;
  disambiguator: string | null;
  position: string;
  jersey_no: number | null;
  status: string;
  photo_url: string | null;
  teams: { name: string } | null;
};

function Name({ player }: { player: PlayerRow }) {
  return (
    <>
      {player.name}
      {/* Admin-only, and only where two players share a name. */}
      {player.disambiguator ? (
        <span className="ml-2 text-small font-normal text-fg-subtle">
          {player.disambiguator}
        </span>
      ) : null}
    </>
  );
}

function Club({ player }: { player: PlayerRow }) {
  if (player.teams?.name) return <>{player.teams.name}</>;
  if (player.status === "retired") return <Badge variant="outline">Retired</Badge>;
  return <span className="text-fg-subtle">Free agent</span>;
}

function Actions({ player, teams }: { player: PlayerRow; teams: TeamOption[] }) {
  return (
    <>
      <PlayerDialog
        teams={teams}
        player={{
          id: player.id,
          team_id: player.team_id ?? "",
          name: player.name,
          position: player.position,
          jersey_no: player.jersey_no,
          photo_url: player.photo_url,
        }}
      />
      <RosterActions playerId={player.id} playerName={player.name} />
    </>
  );
}

export function PlayersTable({
  players,
  teams,
  filtered,
  sort,
}: {
  players: PlayerRow[];
  teams: TeamOption[];
  filtered: boolean;
  sort?: SortState;
}) {
  const columns: Column<PlayerRow>[] = [
    {
      key: "jersey_no",
      priority: 2,
      align: "right",
      header: <SortHeader field="jersey_no">#</SortHeader>,
      cell: (player) => <span className="text-fg-muted">{player.jersey_no ?? "—"}</span>,
    },
    {
      key: "name",
      priority: 1,
      header: <SortHeader field="name">Name</SortHeader>,
      cell: (player) => (
        // Wraps, so a long name never pushes the actions out of view.
        <span className="block font-medium whitespace-normal text-fg">
          <Name player={player} />
        </span>
      ),
    },
    {
      key: "position",
      priority: 2,
      header: <SortHeader field="position">Pos</SortHeader>,
      cell: (player) => <Badge variant="secondary">{player.position}</Badge>,
    },
    {
      key: "team",
      priority: 3,
      header: "Team",
      cell: (player) => (
        <span className="text-fg-muted">
          <Club player={player} />
        </span>
      ),
    },
    {
      key: "actions",
      priority: 1,
      align: "right",
      header: "Actions",
      cell: (player) => (
        <div className="flex justify-end gap-1">
          <Actions player={player} teams={teams} />
        </div>
      ),
    },
  ];

  return (
    <ResponsiveTable
      caption="Players"
      columns={columns}
      rows={players}
      rowKey={(player) => player.id}
      sort={sort}
      cardBreakpoint="md"
      emptyText={
        filtered
          ? "No player matches those filters. Try a shorter search, or clear them."
          : "No players yet."
      }
      renderCard={(player) => (
        <ListCard
          title={<Name player={player} />}
          badge={<Badge variant="secondary">{player.position}</Badge>}
          meta={
            <>
              {player.jersey_no != null ? `#${player.jersey_no} · ` : ""}
              <Club player={player} />
            </>
          }
          actions={<Actions player={player} teams={teams} />}
        />
      )}
    />
  );
}
