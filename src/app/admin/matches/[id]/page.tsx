import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ResultForm,
  LegForm,
  PlayerStatForm,
  WeekAssignForm,
} from "./match-forms";

export const metadata = { title: "Match — VFA Admin" };

export default async function MatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: match } = await supabase
    .from("matches")
    .select(
      "id, competition_id, stage_id, status, home_team_id, away_team_id, home_score, away_score, extra_time, penalties, home_pens, away_pens, winner_team_id, is_two_legged, week_id, competitions(name, slug), home:home_team_id(name), away:away_team_id(name)",
    )
    .eq("id", id)
    .single();

  if (!match) notFound();

  const homeName = match.home?.name ?? "TBD";
  const awayName = match.away?.name ?? "TBD";

  const teamIds = [match.home_team_id, match.away_team_id].filter(
    (t): t is string => Boolean(t),
  );

  const [{ data: players }, { data: legs }, { data: stats }, { data: weeks }] =
    await Promise.all([
      teamIds.length > 0
        ? supabase
            .from("players")
            .select("id, name, team_id, teams(name)")
            .in("team_id", teamIds)
            .order("name")
        : Promise.resolve({ data: [] as never[] }),
      supabase
        .from("match_legs")
        .select("leg, home_team_id, away_team_id, home_score, away_score")
        .eq("match_id", id)
        .order("leg"),
      supabase
        .from("player_match_stats")
        .select("player_id, goals, assists, players(name)")
        .eq("match_id", id),
      supabase
        .from("competition_weeks")
        .select("id, number, name")
        .order("number"),
    ]);

  const playerOptions = (players ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    team_id: p.team_id,
    team_name: p.teams?.name ?? "—",
  }));

  const existing: Record<string, { goals: number; assists: number }> = {};
  for (const s of stats ?? []) {
    existing[s.player_id] = { goals: s.goals, assists: s.assists };
  }

  const weekOptions = (weeks ?? []).map((w) => ({
    id: w.id,
    label: w.name ? `Week ${w.number} — ${w.name}` : `Week ${w.number}`,
  }));

  const legByNumber = new Map(
    (legs ?? []).map((l) => [l.leg, l] as const),
  );

  const winnerName =
    match.winner_team_id === match.home_team_id
      ? homeName
      : match.winner_team_id === match.away_team_id
        ? awayName
        : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href={`/admin/competitions/${match.competitions?.slug ?? ""}`}
          className="text-sm text-fg-muted hover:text-fg"
        >
          ← {match.competitions?.name ?? "Competition"}
        </Link>
        <h1 className="mt-1 font-display text-2xl font-bold text-fg">
          {homeName} <span className="text-fg-subtle">vs</span> {awayName}
        </h1>
        <div className="mt-2 flex items-center gap-2">
          <Badge variant={match.status === "played" ? "default" : "secondary"}>
            {match.status}
          </Badge>
          {match.is_two_legged ? <Badge variant="outline">2-leg</Badge> : null}
          {winnerName ? (
            <span className="text-sm text-success">Winner: {winnerName}</span>
          ) : null}
        </div>
      </div>

      {match.home_team_id && match.away_team_id ? (
        <>
          {match.is_two_legged ? (
            <Card>
              <CardHeader>
                <CardTitle>Two-legged tie</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {[1, 2].map((legNo) => {
                  const leg = legByNumber.get(legNo);
                  // Leg 1: home hosts. Leg 2: away hosts (venues swap).
                  const legHomeId =
                    legNo === 1 ? match.home_team_id! : match.away_team_id!;
                  const legAwayId =
                    legNo === 1 ? match.away_team_id! : match.home_team_id!;
                  const legHomeName = legNo === 1 ? homeName : awayName;
                  const legAwayName = legNo === 1 ? awayName : homeName;
                  return (
                    <LegForm
                      key={legNo}
                      matchId={match.id}
                      leg={legNo}
                      homeTeamId={legHomeId}
                      awayTeamId={legAwayId}
                      homeName={legHomeName}
                      awayName={legAwayName}
                      homeScore={leg?.home_score ?? null}
                      awayScore={leg?.away_score ?? null}
                    />
                  );
                })}
                <p className="text-xs text-fg-subtle">
                  Enter both legs, then set the tie status to “Played” below.
                  Aggregate, away-goals and penalties resolve automatically.
                </p>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>
                {match.is_two_legged ? "Tie status & penalties" : "Result"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResultForm
                match={{
                  id: match.id,
                  status: match.status,
                  home_score: match.home_score,
                  away_score: match.away_score,
                  extra_time: match.extra_time,
                  penalties: match.penalties,
                  home_pens: match.home_pens,
                  away_pens: match.away_pens,
                  home_name: homeName,
                  away_name: awayName,
                }}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Player goals &amp; assists</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <PlayerStatForm
                matchId={match.id}
                competitionId={match.competition_id}
                players={playerOptions}
                existing={existing}
              />
              {stats && stats.length > 0 ? (
                <ul className="divide-y divide-border rounded-md border border-border text-sm">
                  {stats.map((s) => (
                    <li
                      key={s.player_id}
                      className="flex items-center justify-between px-3 py-2"
                    >
                      <span className="text-fg">{s.players?.name ?? "—"}</span>
                      <span className="text-fg-muted">
                        {s.goals} G · {s.assists} A
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-fg-subtle">
                  No goal/assist data entered yet.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardContent className="py-6 text-sm text-fg-muted">
            This match has an undecided participant (TBD). Wire the bracket or
            enter results for the feeding matches first.
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Weekly schedule</CardTitle>
        </CardHeader>
        <CardContent>
          <WeekAssignForm
            matchId={match.id}
            currentWeekId={match.week_id}
            weeks={weekOptions}
          />
        </CardContent>
      </Card>
    </div>
  );
}
