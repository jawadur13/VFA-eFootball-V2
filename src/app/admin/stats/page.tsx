import { requireAdmin } from "@/server/auth";
import { getCurrentSeason } from "@/server/public/seasons";
import { listCompetitions } from "@/server/public/competitions";
import { getLeaderboard, parseMetric, METRIC_LABEL } from "@/server/public/stats";
import { LeaderboardFilters } from "./leaderboard-filters";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/public/empty-state";
import { matchesText } from "@/lib/filter";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "Leaderboards" };

export default async function AdminStatsPage({
  searchParams,
}: {
  searchParams: Promise<{ competition?: string; metric?: string; q?: string }>;
}) {
  await requireAdmin();

  const params = await searchParams;
  const metric = parseMetric(params.metric);
  const competitionId =
    params.competition && params.competition !== "all" ? params.competition : null;

  const season = await getCurrentSeason();
  if (!season) {
    return (
      <p className="rounded-xl bg-bg-elev shadow-e1 p-8 text-center text-fg-muted">
        No active season.
      </p>
    );
  }

  const [competitions, all] = await Promise.all([
    listCompetitions(season.id),
    getLeaderboard({ seasonId: season.id, competitionId, metric, limit: 100 }),
  ]);

  // The club too: "who is scoring for Real Madrid" is the same question.
  const q = (params.q ?? "").trim();
  const rows = all.filter((row) => matchesText([row.playerName, row.teamName], q));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Leaderboards"
        description={
          <>{season.name} — computed from the goals and assists entered on each match.</>
        }
      />

      <LeaderboardFilters
        competitions={competitions.map((c) => ({
          value: c.id,
          label: `${c.code} — ${c.name}`,
        }))}
      />

      {q && rows.length === 0 && all.length > 0 ? (
        <SearchNoMatches query={q} noun="players" filtered={Boolean(competitionId)} />
      ) : (
        <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Player</TableHead>
                <TableHead>Club</TableHead>
                <TableHead className="text-center">{METRIC_LABEL[metric]}</TableHead>
                <TableHead className="text-center">G</TableHead>
                <TableHead className="text-center">A</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length > 0 ? (
                rows.map((row, index) => (
                  <TableRow key={row.playerId}>
                    <TableCell className="tnum text-fg-muted">{index + 1}</TableCell>
                    <TableCell className="font-medium text-fg">{row.playerName}</TableCell>
                    <TableCell className="text-fg-muted">{row.teamName}</TableCell>
                    <TableCell className="tnum text-center font-semibold text-fg">
                      {row[metric]}
                    </TableCell>
                    <TableCell className="tnum text-center text-fg-muted">
                      {row.goals}
                    </TableCell>
                    <TableCell className="tnum text-center text-fg-muted">
                      {row.assists}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="p-0">
                    <EmptyState>
                      No {METRIC_LABEL[metric].toLowerCase()} recorded yet.
                    </EmptyState>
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
