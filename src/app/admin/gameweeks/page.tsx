import Link from "next/link";
import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { getCurrentSeason } from "@/server/public/seasons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DeleteButton } from "@/components/delete-button";
import { GameweekDialog } from "./gameweek-dialog";
import { deleteGameweek, makeCurrentGameweek } from "./actions";

export const metadata = { title: "Gameweeks — VFA Admin" };

const MATCH_STATUS_LABEL: Record<string, string> = {
  scheduled: "Scheduled",
  live: "Live",
  played: "Completed",
  postponed: "Postponed",
  bye: "BYE",
};

export default async function AdminGameweeksPage() {
  const actor = await requireAdmin();
  if (!can(actor, "gameweeks.manage")) return <NoAccess capability="gameweeks.manage" />;

  const season = await getCurrentSeason();
  const supabase = await authedClient();

  if (!season) {
    return (
      <p className="rounded-lg border border-border bg-bg-elev p-8 text-center text-fg-muted">
        Create a season before adding Gameweeks.
      </p>
    );
  }

  const [{ data: gameweeks }, { data: matches }] = await Promise.all([
    supabase
      .from("gameweeks")
      .select("id, number, name, start_date, deadline, status, is_current")
      .eq("season_id", season.id)
      .order("number"),
    supabase
      .from("matches")
      .select(
        "id, gameweek_id, status, competitions!inner(code, name, season_id), rounds(number, label), stages(name), groups(name), home:home_team_id(name), away:away_team_id(name)",
      )
      .eq("competitions.season_id", season.id)
      .not("gameweek_id", "is", null),
  ]);

  const byGameweek = new Map<string, typeof matches>();
  for (const match of matches ?? []) {
    if (!match.gameweek_id) continue;
    const list = byGameweek.get(match.gameweek_id) ?? [];
    list.push(match);
    byGameweek.set(match.gameweek_id, list);
  }

  const formatDeadline = (iso: string) =>
    new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-fg">Gameweeks</h1>
          <p className="max-w-2xl text-sm text-fg-muted">
            {season.name} — one calendar across all four competitions. Assign a whole
            round from a competition&apos;s Fixtures tab, or a single match from its
            own page. A fixture with no Gameweek stays off the public site.
          </p>
        </div>
        <GameweekDialog />
      </div>

      {!gameweeks || gameweeks.length === 0 ? (
        <p className="rounded-lg border border-border bg-bg-elev p-8 text-center text-fg-muted">
          No Gameweeks yet.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {gameweeks.map((gameweek) => {
            const assigned = byGameweek.get(gameweek.id) ?? [];
            return (
              <Card key={gameweek.id}>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    Gameweek {gameweek.number}
                    {gameweek.name ? (
                      <span className="font-normal text-fg-muted">
                        — {gameweek.name}
                      </span>
                    ) : null}
                    {gameweek.is_current ? <Badge>Current</Badge> : null}
                    <Badge
                      variant={gameweek.status === "completed" ? "secondary" : "outline"}
                    >
                      {gameweek.status === "completed" ? "Completed" : "Active"}
                    </Badge>
                    <span className="text-sm font-normal text-fg-subtle">
                      Deadline {formatDeadline(gameweek.deadline)}
                    </span>
                  </CardTitle>
                  <div className="flex items-center gap-1">
                    {!gameweek.is_current ? (
                      <form action={makeCurrentGameweek}>
                        <input type="hidden" name="id" value={gameweek.id} />
                        <Button type="submit" variant="ghost" size="sm">
                          Make current
                        </Button>
                      </form>
                    ) : null}
                    <GameweekDialog gameweek={gameweek} />
                    <DeleteButton
                      action={deleteGameweek}
                      id={gameweek.id}
                      label={`Gameweek ${gameweek.number}`}
                      description="Its matches are not deleted — they become unscheduled and drop off the public fixture list until reassigned."
                    />
                  </div>
                </CardHeader>
                <CardContent>
                  {assigned.length === 0 ? (
                    <p className="text-sm text-fg-subtle">No matches assigned yet.</p>
                  ) : (
                    <ul className="divide-y divide-border rounded-md border border-border">
                      {assigned.map((match) => {
                        const round = match.rounds
                          ? (match.rounds.label ?? `Round ${match.rounds.number}`)
                          : (match.stages?.name ?? "");
                        const context = [round, match.groups?.name]
                          .filter(Boolean)
                          .join(" · ");
                        return (
                          <li
                            key={match.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                          >
                            <span className="flex flex-wrap items-center gap-2">
                              <Badge variant="outline">
                                {match.competitions?.code}
                              </Badge>
                              {context ? (
                                <span className="text-fg-subtle">{context}</span>
                              ) : null}
                              <Link
                                href={`/admin/matches/${match.id}`}
                                className="text-fg hover:underline"
                              >
                                {match.home?.name ?? "TBD"} vs {match.away?.name ?? "TBD"}
                              </Link>
                            </span>
                            <span className="text-fg-muted">
                              {MATCH_STATUS_LABEL[match.status] ?? match.status}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
