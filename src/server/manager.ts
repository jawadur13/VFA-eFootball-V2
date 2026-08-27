import "server-only";

import { authedClient } from "@/server/db";
import { requireManager, type Actor } from "@/server/auth";
import { getCurrentSeason } from "@/server/public/seasons";
import { getTeamMatches, getTeamMatchesAllTime } from "@/server/public/matches";
import { getSquad, sortSquad } from "@/server/public/teams";
import { getTeamHonours } from "@/server/public/honours";
import { tally, type SidedMatch } from "@/lib/head-to-head";

/**
 * Everything the manager dashboard reads.
 *
 * A manager sees exactly one club — their own — and RLS enforces that
 * independently, so these queries are convenience rather than the boundary.
 */
export type ManagerProfile = {
  id: string;
  name: string;
  nickname: string | null;
  bio: string | null;
  photoUrl: string | null;
  socials: { twitter?: string; youtube?: string; discord?: string } | null;
};

export type ManagerContext = {
  actor: Actor;
  managerName: string;
  /** Null only when this login has no manager row, which an admin fixes. */
  manager: ManagerProfile | null;
  team: {
    id: string;
    name: string;
    shortName: string;
    slug: string;
    logoUrl: string | null;
    /** `retired` is what the database calls a club that no longer competes. */
    status: string;
    bio: string | null;
    socials: { twitter?: string; youtube?: string; discord?: string } | null;
  } | null;
};

export async function getManagerContext(): Promise<ManagerContext> {
  const actor = await requireManager();
  const supabase = await authedClient();

  const { data: manager } = await supabase
    .from("managers")
    .select("id, name, nickname, bio, photo_url, socials")
    .eq("profile_id", actor.id)
    .maybeSingle();

  if (!manager) {
    return { actor, managerName: actor.displayName, manager: null, team: null };
  }

  const profile: ManagerProfile = {
    id: manager.id,
    name: manager.name,
    nickname: manager.nickname,
    bio: manager.bio,
    photoUrl: manager.photo_url,
    socials: (manager.socials ?? null) as ManagerProfile["socials"],
  };

  const { data: team } = await supabase
    .from("teams")
    .select("id, name, short_name, slug, logo_url, status, bio, socials")
    .eq("manager_id", manager.id)
    .maybeSingle();

  return {
    actor,
    managerName: manager.name,
    manager: profile,
    team: team
      ? {
          id: team.id,
          name: team.name,
          shortName: team.short_name,
          slug: team.slug,
          logoUrl: team.logo_url,
          status: team.status,
          bio: team.bio,
          socials: (team.socials ?? null) as {
            twitter?: string;
            youtube?: string;
            discord?: string;
          } | null,
        }
      : null,
  };
}

/** The dashboard overview: standing, current Gameweek fixtures, recent results. */
export async function getManagerOverview(teamId: string) {
  const supabase = await authedClient();
  const season = await getCurrentSeason();
  if (!season) {
    return {
      season: null,
      standing: null,
      fixtures: [],
      results: [],
      squadSize: 0,
      honours: [],
      nextUp: null,
    };
  }

  const [matches, squad, honours, everything] = await Promise.all([
    getTeamMatches(teamId, season.id),
    getSquad(teamId),
    getTeamHonours(teamId),
    getTeamMatchesAllTime(teamId),
  ]);

  /*
    League position **in this season**, if the club is in a table.

    The season filter is the whole of it. Without it this took every standings
    row the club had ever had, ordered by rank and took the first — so it
    showed their best finish in any season, under this season's name. Blaze
    Dominion's dashboard read "League position 1 · 65 pts from 24 played" while
    saying "Season 09" beside it and "no fixtures" below: that was Season 06,
    which they won. Every manager whose club is not in the current season saw
    a placing that belonged to a different year.

    Still ordered by rank, because a club can be in four competitions at once
    and the best of them is the one worth a tile — which is why the hint names
    the competition rather than leaving you to guess.
  */
  const { data: standing } = await supabase
    .from("standings")
    .select(
      "rank, played, won, drawn, lost, points, goal_diff, stages!inner(name, competitions!inner(name, slug, season_id))",
    )
    .eq("team_id", teamId)
    .eq("stages.competitions.season_id", season.id)
    .order("rank")
    .limit(1)
    .maybeSingle();

  const fixtures = matches.filter((m) => m.status !== "played");
  const results = matches.filter((m) => m.status === "played").reverse();

  /*
    The next opponent, and what has happened the last times these two met.

    A fixture card says who and when. The question a manager actually asks is
    "how do we do against them", and every match ever played is already in
    hand — `tally` is the same function the public head-to-head runs on.
  */
  const next = fixtures[0];
  const opponentId =
    next && (next.homeTeamId === teamId ? next.awayTeamId : next.homeTeamId);

  const nextUp =
    next && opponentId
      ? {
          match: next,
          opponentName: next.homeTeamId === teamId ? next.awayName : next.homeName,
          record: tally(
            (everything as SidedMatch[]).filter(
              (m) => m.homeTeamId === opponentId || m.awayTeamId === opponentId,
            ),
            teamId,
          ),
        }
      : null;

  return {
    season,
    standing,
    // The whole season, not the next five. A club plays 20-odd matches and the
    // page that hides eighteen of them is a page you leave to go and find them.
    fixtures,
    results,
    squadSize: squad.length,
    honours,
    nextUp,
  };
}

/**
 * The squad, with what each player has actually done this season.
 *
 * Goals, assists, men of the match and the weekly awards are all already in
 * the database and were only readable from a player's own page — so a manager
 * could see their squad, and could not see which of them was scoring. Three
 * queries scoped to this club's players, folded onto the names.
 */
export type SquadRow = Awaited<ReturnType<typeof getSquad>>[number] & {
  goals: number;
  assists: number;
  motm: number;
  awards: number;
};

export async function getManagerSquad(teamId: string): Promise<SquadRow[]> {
  const squad = sortSquad(await getSquad(teamId));
  const ids = squad.map((player) => player.id);

  const season = await getCurrentSeason();
  if (ids.length === 0 || !season) {
    return squad.map((player) => ({
      ...player,
      goals: 0,
      assists: 0,
      motm: 0,
      awards: 0,
    }));
  }

  const supabase = await authedClient();
  const [{ data: stats }, { data: motm }, { data: awards }] = await Promise.all([
    supabase
      .from("player_match_stats")
      .select("player_id, goals, assists, competitions!inner(season_id)")
      .in("player_id", ids)
      .eq("competitions.season_id", season.id),
    supabase
      .from("matches")
      .select("motm_player_id, competitions!inner(season_id)")
      .in("motm_player_id", ids)
      .eq("competitions.season_id", season.id),
    supabase
      .from("player_awards")
      .select("player_id, gameweeks(season_id), competitions(season_id)")
      .in("player_id", ids),
  ]);

  const goals = new Map<string, number>();
  const assists = new Map<string, number>();
  for (const row of stats ?? []) {
    goals.set(row.player_id, (goals.get(row.player_id) ?? 0) + row.goals);
    assists.set(row.player_id, (assists.get(row.player_id) ?? 0) + row.assists);
  }

  const motmBy = new Map<string, number>();
  for (const row of motm ?? []) {
    if (!row.motm_player_id) continue;
    motmBy.set(row.motm_player_id, (motmBy.get(row.motm_player_id) ?? 0) + 1);
  }

  /*
    A player award hangs off either a Gameweek or a competition, never both,
    so the season has to be read from whichever one it has.
  */
  const awardsBy = new Map<string, number>();
  for (const row of awards ?? []) {
    const seasonId = row.gameweeks?.season_id ?? row.competitions?.season_id;
    if (seasonId !== season.id) continue;
    awardsBy.set(row.player_id, (awardsBy.get(row.player_id) ?? 0) + 1);
  }

  return squad.map((player) => ({
    ...player,
    goals: goals.get(player.id) ?? 0,
    assists: assists.get(player.id) ?? 0,
    motm: motmBy.get(player.id) ?? 0,
    awards: awardsBy.get(player.id) ?? 0,
  }));
}
