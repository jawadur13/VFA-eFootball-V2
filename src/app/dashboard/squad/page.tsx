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
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, SearchInput } from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";

export const metadata = { title: "Squad — VFA Manager" };

export default async function DashboardSquadPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim();
  const { team } = await getManagerContext();

  if (!team) {
    return (
      <p className="text-fg-muted">
        You do not have a club assigned yet. An admin will link your account to one
        shortly.
      </p>
    );
  }

  const all = await getManagerSquad(team.id);
  const squad = all.filter((player) => matchesText([player.name, player.position], q));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Squad"
        description={
          <>
            {squad.length} player{squad.length === 1 ? "" : "s"} — read only. Ask an admin
            to add, remove or edit anyone.
          </>
        }
      />

      <FilterBar params={["q"]}>
        <SearchInput placeholder="Search your squad" />
      </FilterBar>

      {squad.length === 0 ? (
        <EmptyState>
          {q ? `No player matches "${q}".` : "No players on your roster yet."}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Player</TableHead>
                <TableHead className="w-16">Pos</TableHead>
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
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
