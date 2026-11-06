import { notFound } from "next/navigation";
import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { getCurrentSeason } from "@/server/public/seasons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import {
  ResultForm,
  PlayerStatForm,
  MotmForm,
  GameweekAssignForm,
  AddSupermatchForm,
} from "./match-forms";
import { PageHeader } from "@/components/ui/page-header";
import { needsSupermatch } from "@/lib/tie";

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
      "id, competition_id, stage_id, status, home_team_id, away_team_id, home_score, away_score, extra_time, penalties, home_pens, away_pens, winner_team_id, is_two_legged, tie_id, leg, decider_match_id, gameweek_id, bracket_slot, motm_player_id, competitions(name, slug), stages(name), rounds(number, label), groups(name), home:home_team_id(name), away:away_team_id(name), tie:tie_id(id, home_score, away_score, status, home_team_id, away_team_id, decider_match_id, winner:winner_team_id(name)), decides:matches!decider_match_id(id, home_score, away_score, rounds(label), home:home_team_id(name), away:away_team_id(name), winner:winner_team_id(name)), next:next_match_id(id, status, home_score, away_score, rounds(number, label), home:home_team_id(name), away:away_team_id(name))",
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

  /*
    The tie this page belongs to, from either side of it: `tie_id` on a leg,
    the row's own id on a tie. Since 0025 a leg is an ordinary match with a
    page of its own, so this card links rather than edits — a leg's score,
    man of the match and scorers are entered on the leg, where they happened.
  */
  const tieId = match.is_two_legged ? match.id : match.tie_id;

  const [
    { data: players },
    { data: legs },
    { data: stats },
    { data: gameweeks },
  ] = await Promise.all([
    teamIds.length > 0 ? matchPlayers(supabase, id) : Promise.resolve({ data: [] }),
    tieId
      ? supabase
          .from("matches")
          .select(
            "id, leg, status, home_score, away_score, gameweeks(number), home:home_team_id(name), away:away_team_id(name)",
          )
          .eq("tie_id", tieId)
          .order("leg")
      : Promise.resolve({ data: [] as never[] }),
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

  const clubName = (teamId: string) =>
    teamId === match.home_team_id ? homeName : teamId === match.away_team_id ? awayName : "—";
  const playerOptions = (players ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    team_id: p.team_id,
    team_name: clubName(p.team_id),
  }));

  const existing: Record<string, { goals: number; assists: number }> = {};
  for (const stat of stats ?? []) {
    existing[stat.player_id] = { goals: stat.goals, assists: stat.assists };
  }

  const gameweekOptions = (gameweeks ?? []).map((gw) => ({
    id: gw.id,
    label: gw.name
      ? `Gameweek ${gw.number} — ${gw.name}`
      : `Gameweek ${gw.number}`,
  }));

  const winnerName =
    match.winner_team_id === match.home_team_id
      ? homeName
      : match.winner_team_id === match.away_team_id
        ? awayName
        : null;

  const context = [
    match.stages?.name,
    match.rounds
      ? (match.rounds.label ?? `Round ${match.rounds.number}`)
      : null,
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
            <Badge
              variant={match.status === "played" ? "default" : "secondary"}
            >
              {match.status}
            </Badge>
            {match.is_two_legged ? (
              <Badge variant="outline">Two legs</Badge>
            ) : null}
            {context ? (
              <span className="text-small text-fg-subtle">{context}</span>
            ) : null}
            {winnerName ? (
              <span className="text-small text-success">
                Winner: {winnerName}
              </span>
            ) : null}
          </>
        }
      />

      {match.home_team_id && match.away_team_id ? (
        <>
          {/*
            A supermatch, from its own page.

            Nothing on this page would otherwise say why these two clubs met a
            third time: it is an ordinary knockout match with a Gameweek, a
            score and a place in both records. The tie it settled is the link.
          */}
          {match.decides.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Supermatch</CardTitle>
              </CardHeader>
              <CardContent>
                {match.decides.map((tie) => (
                  <p key={tie.id} className="text-body text-fg-muted">
                    {tie.rounds?.label ?? "The tie"} finished level —{" "}
                    <Link
                      href={`/admin/matches/${tie.id}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {tie.home?.name ?? "TBD"} {tie.home_score}–
                      {tie.away_score} {tie.away?.name ?? "TBD"} on aggregate
                    </Link>
                    . This match decided it
                    {tie.winner ? `, and ${tie.winner.name} went through` : ""}.
                  </p>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {/*
            Both legs, and a way into each. They are matches now: a leg has its
            own page with its own score, Gameweek, man of the match and
            scorers, so entering one here as a pair of boxes would be a second
            place to record the same game — which is precisely what 0025 was
            for. This card orients rather than edits.
          */}
          {legs && legs.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>
                  {match.is_two_legged ? "Both legs" : "The tie"}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {/*
                  Level, and nothing has settled it — so the tie is owed a
                  supermatch and this is where it is asked for. The page is the
                  only place that knows: `decider_match_id` sat unused for two
                  migrations because creating the match and naming it as the
                  decider were separate jobs, and the second one never happened.
                */}
                {match.is_two_legged &&
                needsSupermatch({
                  homeScore: match.home_score,
                  awayScore: match.away_score,
                  winnerTeamId: match.winner_team_id,
                  deciderMatchId: match.decider_match_id,
                  legsScored: (legs ?? []).filter(
                    (l) =>
                      l.status === "played" &&
                      l.home_score !== null &&
                      l.away_score !== null,
                  ).length,
                }) ? (
                  <div className="flex flex-col gap-3 rounded-lg border border-warning/40 bg-bg-raised p-3">
                    <p className="text-body text-fg-body">
                      Level at {match.home_score}–{match.away_score} after both
                      legs, and nobody has gone through.
                    </p>
                    <p className="text-small text-fg-subtle">
                      Adds a match between the same two clubs and names it as
                      the decider, in this round and{" "}
                      {legs.find((l) => l.leg === 2)?.gameweeks
                        ? `Gameweek ${legs.find((l) => l.leg === 2)?.gameweeks?.number}`
                        : "with no Gameweek yet"}
                      , hosted by whoever hosted the second leg — the way Season
                      8 played both of its supermatches. Move it like any other
                      fixture, then enter the score on its own page. Deleting it
                      leaves the tie undecided again.
                    </p>
                    <div>
                      <AddSupermatchForm tieId={match.id} />
                    </div>
                  </div>
                ) : null}

                {match.is_two_legged && match.decider_match_id ? (
                  <p className="text-small text-fg-muted">
                    Level after both legs.{" "}
                    <Link
                      href={`/admin/matches/${match.decider_match_id}`}
                      className="underline-offset-2 hover:underline"
                    >
                      A supermatch settled it
                    </Link>
                    .
                  </p>
                ) : null}

                {match.tie ? (
                  <p className="text-small text-fg-muted">
                    <Link
                      href={`/admin/matches/${match.tie.id}`}
                      className="underline-offset-2 hover:underline"
                    >
                      The tie
                    </Link>
                    {match.tie.status === "played" &&
                    match.tie.home_score !== null
                      ? ` — ${match.tie.home_score}–${match.tie.away_score} on aggregate` +
                        (match.tie.winner
                          ? `, ${match.tie.winner.name} advance`
                          : "")
                      : " — not settled yet"}
                  </p>
                ) : null}

                <ul className="flex flex-col gap-2">
                  {legs.map((leg) => (
                    <li key={leg.id}>
                      <Link
                        href={`/admin/matches/${leg.id}`}
                        aria-current={leg.id === match.id ? "page" : undefined}
                        className={
                          "flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-bg-hover " +
                          (leg.id === match.id ? "bg-bg-raised" : "")
                        }
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="text-body text-fg-body">
                            {leg.home?.name ?? "TBD"} v{" "}
                            {leg.away?.name ?? "TBD"}
                          </span>
                          <span className="text-small text-fg-subtle">
                            Leg {leg.leg}
                            {leg.gameweeks
                              ? ` · Gameweek ${leg.gameweeks.number}`
                              : " · no Gameweek"}
                            {leg.id === match.id ? " · this page" : ""}
                          </span>
                        </span>
                        <span className="font-display tabular-nums text-fg">
                          {leg.status === "played"
                            ? `${leg.home_score} – ${leg.away_score}`
                            : leg.status}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>

                {match.is_two_legged ? (
                  <p className="text-small text-fg-subtle">
                    Enter each leg on its own page, then set the tie to Played
                    below. The aggregate, away-goals rule, a supermatch and
                    penalties all resolve automatically — the summary score is
                    derived, never typed.
                  </p>
                ) : null}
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
                  {/*
                    The next round is played, so changing who won here is
                    refused by the engine (0035) — said up front rather than
                    discovered as an error on save.
                  */}
                  {match.next &&
                  (match.next.status === "played" ||
                    match.next.status === "live") ? (
                    <p className="mt-4 text-small text-fg-subtle">
                      Feeds:{" "}
                      <Link
                        href={`/admin/matches/${match.next.id}`}
                        className="underline-offset-2 hover:underline"
                      >
                        {match.next.rounds
                          ? `${match.next.rounds.label ?? `Round ${match.next.rounds.number}`} · `
                          : ""}
                        {match.next.home?.name ?? "TBD"} v{" "}
                        {match.next.away?.name ?? "TBD"}
                      </Link>{" "}
                      ({match.next.status}). Revert that result before changing
                      who won this one.
                    </p>
                  ) : null}
                </CardContent>
              </Card>

              {/*
                A man of the match and a goal belong to a game, and a tie is
                not one — both were scored in a leg, which has its own page.
                Offering the forms here would be inviting somebody to file a
                goal against a match nobody played.
              */}
              {match.is_two_legged ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Man of the match, goals &amp; assists</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-body text-fg-muted">
                      Recorded on each leg, above — that is where they happened.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <>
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
                          Available once the result is in — and cleared
                          automatically if the match stops being played.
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
                              <span className="text-fg">
                                {stat.players?.name ?? "—"}
                              </span>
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
              )}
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
            This tie still has an undecided participant. Wire the bracket, or
            enter the result of the match that feeds this slot.
          </CardContent>
        </Card>
      )}

      {canAssignGameweek ? (
        <Card>
          <CardHeader>
            <CardTitle>Gameweek</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {/*
              A tie is not played, it is settled — and it is settled the week
              its second leg is (0028). So this is read out rather than chosen;
              a form here would be overwritten by the trigger the moment leg 2
              moved, which is worse than not offering one.
            */}
            {match.is_two_legged && legs && legs.length > 0 ? (
              <p className="text-body text-fg-muted">
                Follows the second leg —{" "}
                {legs.find((l) => l.leg === 2)?.gameweeks
                  ? `Gameweek ${legs.find((l) => l.leg === 2)?.gameweeks?.number}`
                  : "which has no Gameweek yet"}
                . Set it on that leg.
              </p>
            ) : (
              <>
                <GameweekAssignForm
                  matchId={match.id}
                  currentGameweekId={match.gameweek_id}
                  gameweeks={gameweekOptions}
                />
                <p className="text-small text-fg-subtle">
                  A fixture with no Gameweek stays off the public site until it
                  is assigned. Played matches are always shown.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

/**
 * The players who could have played in this match, each with the club they
 * played for then (`players_at_match`, migration 0038) — so a goal scored
 * before a transfer can still be entered for the old club.
 */
async function matchPlayers(
  supabase: Awaited<ReturnType<typeof authedClient>>,
  matchId: string,
): Promise<{ data: { id: string; name: string; team_id: string }[] }> {
  const { data: squad } = await supabase.rpc("players_at_match", { p_match: matchId });
  const clubs = new Map((squad ?? []).map((row) => [row.player_id, row.team_id]));
  if (clubs.size === 0) return { data: [] };

  const { data: players } = await supabase
    .from("players")
    .select("id, name")
    .in("id", [...clubs.keys()])
    .order("name");

  return {
    data: (players ?? []).map((p) => ({ id: p.id, name: p.name, team_id: clubs.get(p.id) ?? "" })),
  };
}
