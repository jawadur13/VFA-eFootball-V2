import { notFound } from "next/navigation";
import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { getCurrentSeason } from "@/server/public/seasons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ResultForm,
  LegForm,
  PlayerStatForm,
  MotmForm,
  GameweekAssignForm,
} from "./match-forms";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Match — VFA Admin" };

export default async function MatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await requireAdmin();
  const supabase = await authedClient();

  const { data: match } = await supabase
    .from("matches")
    .select(
      "id, competition_id, stage_id, status, home_team_id, away_team_id, home_score, away_score, extra_time, penalties, home_pens, away_pens, winner_team_id, is_two_legged, gameweek_id, bracket_slot, motm_player_id, competitions(name, slug), stages(name), rounds(number, label), groups(name), home:home_team_id(name), away:away_team_id(name)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!match) notFound();

  const homeName = match.home?.name ?? "TBD";
  const awayName = match.away?.name ?? "TBD";
  const teamIds = [match.home_team_id, match.away_team_id].filter(
    (value): value is string => Boolean(value),
  );

  const season = await getCurrentSeason();

  const [{ data: players }, { data: legs }, { data: stats }, { data: gameweeks }] =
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
      season
        ? supabase
            .from("gameweeks")
            .select("id, number, name")
            .eq("season_id", season.id)
            .order("number")
        : Promise.resolve({ data: [] as never[] }),
    ]);

  const playerOptions = (players ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    team_id: p.team_id ?? "",
    team_name: p.teams?.name ?? "—",
  }));

  const existing: Record<string, { goals: number; assists: number }> = {};
  for (const stat of stats ?? []) {
    existing[stat.player_id] = { goals: stat.goals, assists: stat.assists };
  }

  const gameweekOptions = (gameweeks ?? []).map((gw) => ({
    id: gw.id,
    label: gw.name ? `Gameweek ${gw.number} — ${gw.name}` : `Gameweek ${gw.number}`,
  }));

  const legByNumber = new Map((legs ?? []).map((leg) => [leg.leg, leg] as const));

  const winnerName =
    match.winner_team_id === match.home_team_id
      ? homeName
      : match.winner_team_id === match.away_team_id
        ? awayName
        : null;

  const context = [
    match.stages?.name,
    match.rounds ? (match.rounds.label ?? `Round ${match.rounds.number}`) : null,
    match.groups?.name,
    match.bracket_slot,
  ]
    .filter(Boolean)
    .join(" · ");

  const canEnterResults = can(actor, "results.enter");
  const canAssignGameweek = can(actor, "gameweeks.manage");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{
          href: `/admin/competitions/${match.competitions?.slug ?? ""}`,
          label: match.competitions?.name ?? "Competition",
        }}
        title={
          <>
            {homeName} <span className="text-fg-subtle">vs</span> {awayName}
          </>
        }
        meta={
          <>
            <Badge variant={match.status === "played" ? "default" : "secondary"}>
              {match.status}
            </Badge>
            {match.is_two_legged ? <Badge variant="outline">Two legs</Badge> : null}
            {context ? (
              <span className="text-small text-fg-subtle">{context}</span>
            ) : null}
            {winnerName ? (
              <span className="text-small text-success">Winner: {winnerName}</span>
            ) : null}
          </>
        }
      />

      {match.home_team_id && match.away_team_id ? (
        <>
          {match.is_two_legged ? (
            <Card>
              <CardHeader>
                <CardTitle>Legs</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {[1, 2].map((legNo) => {
                  const leg = legByNumber.get(legNo);
                  // Venues swap in leg 2.
                  const legHomeId =
                    legNo === 1 ? match.home_team_id! : match.away_team_id!;
                  const legAwayId =
                    legNo === 1 ? match.away_team_id! : match.home_team_id!;
                  return (
                    <LegForm
                      key={legNo}
                      matchId={match.id}
                      leg={legNo}
                      homeTeamId={legHomeId}
                      awayTeamId={legAwayId}
                      homeName={legNo === 1 ? homeName : awayName}
                      awayName={legNo === 1 ? awayName : homeName}
                      homeScore={leg?.home_score ?? null}
                      awayScore={leg?.away_score ?? null}
                    />
                  );
                })}
                <p className="text-small text-fg-subtle">
                  Enter both legs, then set the tie to Played below. The aggregate,
                  away-goals rule and penalties resolve automatically — the summary score
                  is derived, never typed.
                </p>
              </CardContent>
            </Card>
          ) : null}

          {canEnterResults ? (
            <>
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
                      is_two_legged: match.is_two_legged,
                    }}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Man of the match</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <MotmForm
                    matchId={match.id}
                    players={playerOptions}
                    current={match.motm_player_id}
                    disabled={match.status !== "played"}
                  />
                  {match.status !== "played" ? (
                    <p className="text-small text-fg-subtle">
                      Available once the result is in — and cleared automatically if
                      the match stops being played.
                    </p>
                  ) : null}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Goals &amp; assists</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <PlayerStatForm
                    matchId={match.id}
                    competitionId={match.competition_id}
                    players={playerOptions}
                    existing={existing}
                  />
                  {stats && stats.length > 0 ? (
                    <ul className="divide-y divide-border rounded-md bg-bg-raised text-body">
                      {stats.map((stat) => (
                        <li
                          key={stat.player_id}
                          className="flex items-center justify-between px-3 py-2"
                        >
                          <span className="text-fg">{stat.players?.name ?? "—"}</span>
                          <span className="text-fg-muted">
                            {stat.goals} G · {stat.assists} A
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-body text-fg-subtle">
                      No goals or assists recorded yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="py-6 text-body text-fg-muted">
                You do not have permission to enter results for this match.
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <Card>
          <CardContent className="py-6 text-body text-fg-muted">
            This tie still has an undecided participant. Wire the bracket, or enter the
            result of the match that feeds this slot.
          </CardContent>
        </Card>
      )}

      {canAssignGameweek ? (
        <Card>
          <CardHeader>
            <CardTitle>Gameweek</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <GameweekAssignForm
              matchId={match.id}
              currentGameweekId={match.gameweek_id}
              gameweeks={gameweekOptions}
            />
            <p className="text-small text-fg-subtle">
              A fixture with no Gameweek stays off the public site until it is assigned.
              Played matches are always shown.
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
