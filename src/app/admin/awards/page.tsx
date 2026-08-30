import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { getCurrentSeason } from "@/server/public/seasons";
import { NoAccess } from "@/components/admin/no-access";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { AwardForm } from "./award-forms";
import { AwardFilters } from "./award-filters";

export const metadata = { title: "Awards — VFA Admin" };

/** A player who might deserve it, and the reason they are on the list. */
type Candidate = { id: string; name: string; team: string; why: string };

/**
 * Player of the week and player of the tournament.
 *
 * Its own page rather than a corner of the Gameweeks one: that page belongs to
 * `gameweeks.manage`, and these awards belong to whoever enters results, which
 * is a different person on a different day.
 *
 * Nothing here is computed. The lists are evidence, not a verdict — a
 * goalkeeper who kept a clean sheet in a final will not be on them and can
 * still win, which is why the picker also holds every player.
 */
export default async function AdminAwardsPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  const { state } = await searchParams;
  const actor = await requireAdmin();
  if (!can(actor, "results.enter"))
    return <NoAccess capability="results.enter" />;

  const season = await getCurrentSeason();
  const supabase = await authedClient();

  if (!season) {
    return (
      <p className="rounded-xl bg-bg-elev p-8 text-center text-fg-muted shadow-e1">
        No season is running yet.
      </p>
    );
  }

  const [
    { data: gameweeks },
    { data: competitions },
    { data: matches },
    { data: stats },
    { data: awards },
    { data: players },
  ] = await Promise.all([
    supabase
      .from("gameweeks")
      .select("id, number, name, is_current")
      .eq("season_id", season.id)
      .order("number", { ascending: false }),
    supabase
      .from("competitions")
      .select("id, code, name, slug")
      .eq("season_id", season.id)
      .order("code"),
    supabase
      .from("matches")
      .select(
        "id, gameweek_id, competition_id, status, motm_player_id, competitions!inner(season_id)",
      )
      .eq("competitions.season_id", season.id)
      .eq("status", "played"),
    supabase
      .from("player_match_stats")
      .select(
        "player_id, match_id, competition_id, goals, assists, players(name, teams(name)), competitions!inner(season_id)",
      )
      .eq("competitions.season_id", season.id),
    supabase
      .from("player_awards")
      .select("gameweek_id, competition_id, player_id, subject_name, note"),
    supabase
      .from("players")
      .select("id, name, teams(name)")
      .eq("status", "active")
      .order("name"),
  ]);

  const everyone = (players ?? []).map((player) => ({
    id: player.id,
    name: player.name,
    team: player.teams?.name ?? "No club",
  }));

  const awardFor = (key: "gameweek_id" | "competition_id", id: string) =>
    (awards ?? []).find((award) => award[key] === id) ?? null;

  /** Which Gameweek and competition each played match belongs to. */
  const matchGameweek = new Map<string, string | null>();
  const playedGameweeks = new Set<string>();
  const motmByGameweek = new Map<string, Set<string>>();
  const motmByCompetition = new Map<string, Set<string>>();

  for (const match of matches ?? []) {
    matchGameweek.set(match.id, match.gameweek_id);
    if (match.gameweek_id) playedGameweeks.add(match.gameweek_id);

    if (match.motm_player_id) {
      if (match.gameweek_id) {
        const set = motmByGameweek.get(match.gameweek_id) ?? new Set();
        set.add(match.motm_player_id);
        motmByGameweek.set(match.gameweek_id, set);
      }
      const set = motmByCompetition.get(match.competition_id) ?? new Set();
      set.add(match.motm_player_id);
      motmByCompetition.set(match.competition_id, set);
    }
  }

  /** Goals and assists, totalled per Gameweek and per competition. */
  type Tally = { name: string; team: string; goals: number; assists: number };
  const perGameweek = new Map<string, Map<string, Tally>>();
  const perCompetition = new Map<string, Map<string, Tally>>();

  const add = (
    into: Map<string, Map<string, Tally>>,
    key: string,
    playerId: string,
    row: { name: string; team: string; goals: number; assists: number },
  ) => {
    const bucket = into.get(key) ?? new Map<string, Tally>();
    const current = bucket.get(playerId) ?? {
      name: row.name,
      team: row.team,
      goals: 0,
      assists: 0,
    };
    current.goals += row.goals;
    current.assists += row.assists;
    bucket.set(playerId, current);
    into.set(key, bucket);
  };

  for (const stat of stats ?? []) {
    const row = {
      name: stat.players?.name ?? "Unknown",
      team: stat.players?.teams?.name ?? "—",
      goals: stat.goals,
      assists: stat.assists,
    };
    const gameweekId = matchGameweek.get(stat.match_id);
    if (gameweekId) add(perGameweek, gameweekId, stat.player_id, row);
    add(perCompetition, stat.competition_id, stat.player_id, row);
  }

  /**
   * The five who did most, plus anyone who was man of the match.
   *
   * Ordered by goals then assists, which is the ordering the seed script uses
   * and the one anybody would reach for — but it is a list to read, not a
   * ranking to obey.
   */
  const candidatesFrom = (
    tallies: Map<string, Tally> | undefined,
    motm: Set<string> | undefined,
  ): Candidate[] => {
    const rows = [...(tallies?.entries() ?? [])]
      .sort(([, a], [, b]) => b.goals - a.goals || b.assists - a.assists)
      .slice(0, 5)
      .map(([id, tally]) => ({
        id,
        name: tally.name,
        team: tally.team,
        why: [
          tally.goals > 0 ? `${tally.goals}G` : null,
          tally.assists > 0 ? `${tally.assists}A` : null,
          motm?.has(id) ? "MOTM" : null,
        ]
          .filter(Boolean)
          .join(" · "),
      }));

    const seen = new Set(rows.map((row) => row.id));
    for (const id of motm ?? []) {
      if (seen.has(id)) continue;
      const player = everyone.find((one) => one.id === id);
      if (player) rows.push({ ...player, why: "MOTM" });
    }
    return rows;
  };

  /*
    Only Gameweeks with a played match — a week nobody has played has nobody to
    give an award to — and then whichever half the filter asked for.
  */
  const playedWeeks = (gameweeks ?? []).filter((week) =>
    playedGameweeks.has(week.id),
  );
  const awaiting = playedWeeks.filter(
    (week) => !awardFor("gameweek_id", week.id),
  );
  const weeks =
    state === "awaiting"
      ? awaiting
      : state === "chosen"
        ? playedWeeks.filter((week) =>
            Boolean(awardFor("gameweek_id", week.id)),
          )
        : playedWeeks;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Awards"
        description={
          <>
            {season.name} — player of the week for each Gameweek, and player of
            the tournament for each competition. You pick; nothing here is
            worked out automatically.
            {awaiting.length > 0
              ? ` ${awaiting.length} of ${playedWeeks.length} Gameweeks still need one.`
              : playedWeeks.length > 0
                ? " Every played Gameweek has one."
                : ""}
          </>
        }
      />

      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle font-display text-fg">
          Player of the tournament
        </h2>
        <p className="text-small text-fg-subtle">
          One per competition, for when it finishes. It appears on the honours
          board beside the champions.
        </p>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {(competitions ?? []).map((competition) => {
            const award = awardFor("competition_id", competition.id);
            return (
              <Card key={competition.id}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{competition.code}</Badge>
                    {competition.name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <AwardForm
                    kind="player_of_the_tournament"
                    parentId={competition.id}
                    players={everyone}
                    candidates={candidatesFrom(
                      perCompetition.get(competition.id),
                      motmByCompetition.get(competition.id),
                    )}
                    current={award?.player_id ?? null}
                    currentName={award?.subject_name ?? null}
                    note={award?.note ?? null}
                  />
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle font-display text-fg">
          Player of the week
        </h2>
        <p className="text-small text-fg-subtle">
          Only Gameweeks with a played match in them. Newest first.
        </p>
        <AwardFilters />
        {weeks.length === 0 ? (
          <p className="rounded-xl bg-bg-elev p-6 text-body text-fg-muted shadow-e1">
            {playedWeeks.length === 0
              ? "No Gameweek has a played match yet."
              : state === "awaiting"
                ? "Every played Gameweek has a player of the week."
                : "No Gameweek has one yet."}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {weeks.map((week) => {
              const award = awardFor("gameweek_id", week.id);
              return (
                // Marked so the filter check can count these without also
                // counting the competition cards above, which it does not filter.
                <Card key={week.id} data-award="week">
                  <CardHeader>
                    <CardTitle className="flex flex-wrap items-center gap-2">
                      {week.name
                        ? `Gameweek ${week.number} — ${week.name}`
                        : `Gameweek ${week.number}`}
                      {week.is_current ? <Badge>current</Badge> : null}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <AwardForm
                      kind="player_of_the_week"
                      parentId={week.id}
                      players={everyone}
                      candidates={candidatesFrom(
                        perGameweek.get(week.id),
                        motmByGameweek.get(week.id),
                      )}
                      current={award?.player_id ?? null}
                      currentName={award?.subject_name ?? null}
                      note={award?.note ?? null}
                    />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
