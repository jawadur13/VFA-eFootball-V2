import { createClient } from "@/utils/supabase/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LeaderboardFilters } from "./leaderboard-filters";

export const metadata = { title: "Leaderboards — VFA Admin" };

type Metric = "goals" | "assists" | "involvement";
const METRIC_LABEL: Record<Metric, string> = {
  goals: "Goals",
  assists: "Assists",
  involvement: "Involvement",
};

export default async function AdminStatsPage({
  searchParams,
}: {
  searchParams: Promise<{ competition?: string; metric?: string }>;
}) {
  const sp = await searchParams;
  const metric: Metric =
    sp.metric === "assists" || sp.metric === "involvement"
      ? sp.metric
      : "goals";
  const competitionId = sp.competition ?? "all";

  const supabase = await createClient();

  const { data: competitions } = await supabase
    .from("competitions")
    .select("id, name, code")
    .order("code");

  // Resolve player + team names for display in one pass.
  const { data: playersData } = await supabase
    .from("players")
    .select("id, name, teams(name)");
  const playerMap = new Map(
    (playersData ?? []).map((p) => [
      p.id,
      { name: p.name, team: p.teams?.name ?? "—" },
    ]),
  );

  type Row = {
    player_id: string | null;
    goals: number | null;
    assists: number | null;
    involvement: number | null;
    appearances: number | null;
  };

  let rows: Row[] = [];
  if (competitionId === "all") {
    const { data } = await supabase
      .from("player_overall_stats")
      .select("player_id, goals, assists, involvement, appearances");
    rows = data ?? [];
  } else {
    const { data } = await supabase
      .from("player_competition_stats")
      .select("player_id, goals, assists, involvement, appearances")
      .eq("competition_id", competitionId);
    rows = data ?? [];
  }

  const ranked = rows
    .map((r) => ({
      player_id: r.player_id,
      goals: r.goals ?? 0,
      assists: r.assists ?? 0,
      involvement: r.involvement ?? 0,
      appearances: r.appearances ?? 0,
    }))
    .filter((r) => r[metric] > 0)
    .sort((a, b) => b[metric] - a[metric])
    .slice(0, 50);

  const competitionOptions = (competitions ?? []).map((c) => ({
    value: c.id,
    label: `${c.code} — ${c.name}`,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-fg">
          Leaderboards
        </h1>
        <p className="text-sm text-fg-muted">
          Derived from match goal &amp; assist entries. Filter per competition
          or view combined totals.
        </p>
      </div>

      <LeaderboardFilters
        competitions={competitionOptions}
        metric={metric}
        competition={competitionId}
      />

      <div className="rounded-lg border border-border bg-bg-elev">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>Player</TableHead>
              <TableHead>Team</TableHead>
              <TableHead className="text-right">
                {METRIC_LABEL[metric]}
              </TableHead>
              <TableHead className="text-right">G</TableHead>
              <TableHead className="text-right">A</TableHead>
              <TableHead className="text-right">Apps</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ranked.length > 0 ? (
              ranked.map((r, i) => {
                const info = r.player_id
                  ? playerMap.get(r.player_id)
                  : undefined;
                return (
                  <TableRow key={r.player_id ?? i}>
                    <TableCell className="tnum text-fg-muted">{i + 1}</TableCell>
                    <TableCell className="font-medium text-fg">
                      {info?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-fg-muted">
                      {info?.team ?? "—"}
                    </TableCell>
                    <TableCell className="tnum text-right font-semibold text-fg">
                      {r[metric]}
                    </TableCell>
                    <TableCell className="tnum text-right text-fg-muted">
                      {r.goals}
                    </TableCell>
                    <TableCell className="tnum text-right text-fg-muted">
                      {r.assists}
                    </TableCell>
                    <TableCell className="tnum text-right text-fg-muted">
                      {r.appearances}
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-10 text-center text-fg-muted"
                >
                  No {METRIC_LABEL[metric].toLowerCase()} recorded yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
