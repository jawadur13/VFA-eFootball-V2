import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { TeamCrest } from "@/components/public/team-crest";
import { StatsFilters } from "./stats-filters";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "Stats — VFA" };

type Metric = "goals" | "assists" | "involvement";
const METRIC_LABEL: Record<Metric, string> = {
  goals: "Goals",
  assists: "Assists",
  involvement: "Involvement",
};

export default async function StatsPage({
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

  const [{ data: competitions }, { data: playersData }] = await Promise.all([
    supabase.from("competitions").select("id, name, code").order("code"),
    supabase.from("players").select("id, name, teams(name, slug, logo_url)"),
  ]);

  const playerMap = new Map(
    (playersData ?? []).map((p) => {
      const team = Array.isArray(p.teams) ? p.teams[0] : p.teams;
      return [
        p.id,
        {
          name: p.name,
          team: team?.name ?? "—",
          teamSlug: team?.slug ?? null,
          teamLogo: team?.logo_url ?? null,
        },
      ];
    }),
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
        <h1 className="font-display text-3xl font-bold text-fg">Statistics</h1>
        <p className="text-fg-muted">
          Top scorers, assisters and goal involvement — per competition or
          combined.
        </p>
      </div>

      <StatsFilters
        competitions={competitionOptions}
        metric={metric}
        competition={competitionId}
      />

      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead>Player</TableHead>
              <TableHead>Team</TableHead>
              <TableHead className="text-center">
                {METRIC_LABEL[metric]}
              </TableHead>
              <TableHead className="text-center">G</TableHead>
              <TableHead className="text-center">A</TableHead>
              <TableHead className="text-center">Apps</TableHead>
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
                    <TableCell className="tnum text-fg-muted">
                      {i + 1}
                    </TableCell>
                    <TableCell>
                      {r.player_id ? (
                        <Link
                          href={`/players/${r.player_id}`}
                          className="font-medium text-fg hover:underline"
                        >
                          {info?.name ?? "—"}
                        </Link>
                      ) : (
                        <span className="font-medium text-fg">
                          {info?.name ?? "—"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {info?.teamSlug ? (
                        <Link
                          href={`/teams/${info.teamSlug}`}
                          className="flex items-center gap-2 text-fg-muted hover:underline"
                        >
                          <TeamCrest
                            name={info.team}
                            logoUrl={info.teamLogo}
                            size={18}
                          />
                          {info.team}
                        </Link>
                      ) : (
                        <span className="text-fg-muted">
                          {info?.team ?? "—"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="tnum text-center font-semibold text-fg">
                      {r[metric]}
                    </TableCell>
                    <TableCell className="tnum text-center text-fg-muted">
                      {r.goals}
                    </TableCell>
                    <TableCell className="tnum text-center text-fg-muted">
                      {r.assists}
                    </TableCell>
                    <TableCell className="tnum text-center text-fg-muted">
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
