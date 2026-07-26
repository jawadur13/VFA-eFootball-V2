import { createClient } from "@/utils/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExportButton, ResetButton } from "./season-controls";

export const metadata = { title: "Season — VFA Admin" };

async function countRows(
  supabase: Awaited<ReturnType<typeof createClient>>,
  table:
    | "matches"
    | "standings"
    | "player_match_stats"
    | "competition_weeks"
    | "stages",
): Promise<number> {
  const { count } = await supabase
    .from(table)
    .select("*", { count: "exact", head: true });
  return count ?? 0;
}

export default async function AdminSeasonPage() {
  const supabase = await createClient();

  const [matches, standings, playerStats, weeks, stages] = await Promise.all([
    countRows(supabase, "matches"),
    countRows(supabase, "standings"),
    countRows(supabase, "player_match_stats"),
    countRows(supabase, "competition_weeks"),
    countRows(supabase, "stages"),
  ]);

  const summary = [
    { label: "Matches", value: matches },
    { label: "Standings rows", value: standings },
    { label: "Player stat entries", value: playerStats },
    { label: "Competition weeks", value: weeks },
    { label: "Stages", value: stages },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-fg">Season</h1>
        <p className="text-sm text-fg-muted">
          Export the current season as a backup, or reset to start a new one.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Current season data</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {summary.map((s) => (
              <div key={s.label} className="flex flex-col gap-1">
                <dt className="text-xs text-fg-muted">{s.label}</dt>
                <dd className="tnum font-display text-2xl font-bold text-fg">
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Export</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-fg-muted">
            Downloads a JSON backup of the full dataset — competitions,
            structure, matches, standings, weekly deadlines, and player
            goals/assists, plus teams, players, and managers for context. The
            file is generated on demand and never stored on the server.
          </p>
          <div>
            <ExportButton />
          </div>
        </CardContent>
      </Card>

      <Card className="border-danger/40">
        <CardHeader>
          <CardTitle className="text-danger">Danger zone</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-fg-muted">
            Resetting clears all competition data (matches, results, standings,
            brackets, groups, weekly deadlines, player stats) and returns every
            competition to draft. Teams, players, managers, and news are kept.
            <span className="font-medium text-fg">
              {" "}
              Download an export first — this cannot be undone.
            </span>
          </p>
          <div>
            <ResetButton />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
