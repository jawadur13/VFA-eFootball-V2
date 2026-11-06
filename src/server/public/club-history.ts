import "server-only";

import { must, mustMaybe } from "@/server/public/must";
import { onlyGames } from "@/server/public/only-games";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

type Code = Database["public"]["Enums"]["competition_code"];

export type ManagedClub = {
  teamId: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
  /** The seasons they had it, newest first. */
  seasons: number[];
  /** True when this is the club they run now, not one they used to. */
  current: boolean;
};

/**
 * The clubs a manager has run, and when.
 *
 * `teams.manager_id` answers "which club now" and nothing else — it is unique,
 * because four RLS and storage rules read it to decide who may edit a club, so
 * it cannot be made to hold a history without handing out write access to every
 * club in that history. `season_team_snapshots` is where the history goes: one
 * row per club per season, with the manager who had it.
 *
 * That is why a manager can appear on a retired club here while running a live
 * one — Tashil Tazim has The Hate Central FC today and Chatgaiya FC in Seasons
 * 1, 3 and 4 — without the two records fighting over one column.
 *
 * The current club comes first and is always included, even with no snapshots
 * behind it, because a manager appointed this season has run a club whether or
 * not a season has closed since.
 */
export async function getManagedClubs(managerId: string): Promise<ManagedClub[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.managers, TAG.teams, TAG.seasons);
  const supabase = publicClient();

  const [snapshotsRes, currentRes] = await Promise.all([
    supabase
      .from("season_team_snapshots")
      .select("team_id, name, seasons(number), teams(slug, logo_url)")
      .eq("manager_id", managerId),
    supabase
      .from("teams")
      .select("id, name, slug, logo_url, status")
      .eq("manager_id", managerId)
      .maybeSingle(),
  ]);
  const snapshots = must(snapshotsRes);
  const current = mustMaybe(currentRes);

  const byTeam = new Map<string, ManagedClub>();

  if (current) {
    byTeam.set(current.id, {
      teamId: current.id,
      name: current.name,
      slug: current.slug,
      logoUrl: current.logo_url,
      seasons: [],
      // Holding a retired club is not managing one now. Sixteen of these
      // managers sit on `teams.manager_id` for a club that stopped playing
      // years ago, and calling that "current" would be a plain untruth.
      current: current.status === "active",
    });
  }

  for (const row of snapshots ?? []) {
    const club = byTeam.get(row.team_id) ?? {
      teamId: row.team_id,
      // The snapshot's name is the club as it was that season; a club that has
      // since been renamed keeps the name it played under.
      name: row.name,
      slug: row.teams?.slug ?? null,
      logoUrl: row.teams?.logo_url ?? null,
      seasons: [],
      current: false,
    };
    const number = row.seasons?.number;
    if (typeof number === "number") club.seasons.push(number);
    byTeam.set(row.team_id, club);
  }

  return [...byTeam.values()]
    .map((club) => ({ ...club, seasons: club.seasons.sort((a, b) => b - a) }))
    .sort((a, b) => {
      if (a.current !== b.current) return a.current ? -1 : 1;
      return (b.seasons[0] ?? 0) - (a.seasons[0] ?? 0);
    });
}

export type PastManager = {
  managerId: string | null;
  name: string;
  seasons: number[];
};

/**
 * Who has run this club, from the snapshots — for a club with no current
 * manager, which is every retired one.
 */
export async function getClubManagers(teamId: string): Promise<PastManager[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.managers, TAG.teams, TAG.seasons);
  const supabase = publicClient();

  const data = must(await supabase
    .from("season_team_snapshots")
    .select("manager_id, manager_name, seasons(number)")
    .eq("team_id", teamId)
    .not("manager_name", "is", null));

  const byName = new Map<string, PastManager>();
  for (const row of data ?? []) {
    const key = row.manager_id ?? row.manager_name ?? "";
    const entry = byName.get(key) ?? {
      managerId: row.manager_id,
      name: row.manager_name ?? "",
      seasons: [],
    };
    const number = row.seasons?.number;
    if (typeof number === "number") entry.seasons.push(number);
    byName.set(key, entry);
  }

  return [...byName.values()]
    .map((m) => ({ ...m, seasons: m.seasons.sort((a, b) => b - a) }))
    .sort((a, b) => (b.seasons[0] ?? 0) - (a.seasons[0] ?? 0));
}

export type ClubRecord = {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  winRate: number;
};

export type ClubSeason = {
  seasonId: string;
  seasonNumber: number;
  seasonName: string;
  seasonSlug: string;
  competitionCode: Code;
  competitionName: string;
  competitionSlug: string;
  /** Where they finished, when the competition had a table. */
  rank: number | null;
  record: ClubRecord;
  /** "champion" or "runner_up", if they won something. */
  honour: string | null;
};

/** Nothing played is a record of nothing, not a division by zero. */
function toRecord(rows: {
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
}): ClubRecord {
  const played = rows.won + rows.drawn + rows.lost;
  return {
    played,
    won: rows.won,
    drawn: rows.drawn,
    lost: rows.lost,
    goalsFor: rows.goalsFor,
    goalsAgainst: rows.goalsAgainst,
    goalDiff: rows.goalsFor - rows.goalsAgainst,
    winRate: played > 0 ? (rows.won / played) * 100 : 0,
  };
}

/**
 * A club's whole record, and its season-by-season history.
 *
 * Counted from the matches rather than summed from the standings tables, and
 * the difference matters: a knockout stage has no table, so a club's cup runs
 * would be missing entirely from a sum of tables. This is every competitive
 * match the club has played — which is what "all competitions" means and what
 * the season tables deliberately are not.
 */
export async function getClubHistory(teamId: string): Promise<{
  allTime: ClubRecord;
  seasons: ClubSeason[];
}> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.matches, TAG.teams, TAG.honours, TAG.standings);

  const supabase = publicClient();

  const [matchesRes, awardsRes, standingsRes] = await Promise.all([
    /*
      Games, not ties. This count is the reason 0025 happened: a two-legged
      tie is a `matches` row holding the aggregate that nobody played, so
      counting it made a club's record disagree with its own fixture list —
      and a 6–6 aggregate arrived as a draw for both clubs, when in fact each
      had won one leg and lost the other.
    */
    onlyGames(
      supabase
        .from("matches")
        .select(
          "home_team_id, away_team_id, home_score, away_score, competitions!inner(id, code, name, slug, season_id, seasons!inner(id, number, name, slug))",
        ),
    )
      .eq("status", "played")
      .not("home_score", "is", null)
      .not("away_score", "is", null)
      .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`),
    supabase
      .from("season_awards")
      .select("kind, season_id, competition_id")
      .eq("team_id", teamId),
    supabase
      .from("standings")
      .select("rank, stages!inner(competition_id)")
      .eq("team_id", teamId),
  ]);
  const matches = must(matchesRes);
  const awards = must(awardsRes);
  const standings = must(standingsRes);

  const rankByCompetition = new Map<string, number>();
  for (const row of standings ?? []) {
    const competitionId = row.stages?.competition_id;
    // A club can appear in more than one stage of a competition; the league
    // table is the one worth quoting, and it is the one with a rank.
    if (competitionId && row.rank !== null && !rankByCompetition.has(competitionId)) {
      rankByCompetition.set(competitionId, row.rank);
    }
  }

  const honourByCompetition = new Map<string, string>();
  for (const award of awards ?? []) {
    if (!award.competition_id) continue;
    // A champion outranks a runner-up if somehow both are recorded.
    if (award.kind === "champion" || !honourByCompetition.has(award.competition_id)) {
      honourByCompetition.set(award.competition_id, award.kind);
    }
  }

  type Tally = {
    won: number;
    drawn: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
  };
  const blank = (): Tally => ({
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
  });

  const overall = blank();
  const byCompetition = new Map<
    string,
    { tally: Tally; row: Omit<ClubSeason, "record"> }
  >();

  for (const match of matches ?? []) {
    const competition = match.competitions;
    if (!competition || match.home_score === null || match.away_score === null) continue;

    const home = match.home_team_id === teamId;
    const scored = home ? match.home_score : match.away_score;
    const conceded = home ? match.away_score : match.home_score;

    const add = (tally: Tally) => {
      tally.goalsFor += scored;
      tally.goalsAgainst += conceded;
      if (scored > conceded) tally.won++;
      else if (scored < conceded) tally.lost++;
      else tally.drawn++;
    };

    add(overall);

    let entry = byCompetition.get(competition.id);
    if (!entry) {
      const season = competition.seasons;
      entry = {
        tally: blank(),
        row: {
          seasonId: season.id,
          seasonNumber: season.number,
          seasonName: season.name,
          seasonSlug: season.slug,
          competitionCode: competition.code,
          competitionName: competition.name,
          competitionSlug: competition.slug,
          rank: rankByCompetition.get(competition.id) ?? null,
          honour: honourByCompetition.get(competition.id) ?? null,
        },
      };
      byCompetition.set(competition.id, entry);
    }
    add(entry.tally);
  }

  const seasons = [...byCompetition.values()]
    .map(({ tally, row }) => ({ ...row, record: toRecord(tally) }))
    // Newest season first, and within it the competitions in their usual order.
    .sort(
      (a, b) =>
        b.seasonNumber - a.seasonNumber ||
        a.competitionCode.localeCompare(b.competitionCode),
    );

  return { allTime: toRecord(overall), seasons };
}

export type SeasonSquad = {
  seasonId: string;
  seasonName: string;
  seasonNumber: number;
  players: {
    playerId: string;
    name: string;
    position: string;
    jerseyNo: number | null;
    fromGameweek: number | null;
    toGameweek: number | null;
  }[];
};

/**
 * Who was in this club's squad, season by season.
 *
 * From `roster_memberships`, not from `players.team_id` — which is the whole
 * reason that table exists. `team_id` says where a player is **now**, and in a
 * league that re-drafts every squad from nothing that is the wrong answer to
 * "who played for us in Season 6" about eleven months of the year.
 *
 * The name and shirt number are the ones recorded at the time, so a rename or
 * a new number never rewrites a squad that has already been played.
 */
export async function getClubSeasonSquads(teamId: string): Promise<SeasonSquad[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.teams, TAG.players);

  const supabase = publicClient();

  const data = must(await supabase
    .from("roster_memberships")
    .select(
      "player_id, name, position, jersey_no, season_id, seasons!inner(name, number), joined:joined_gameweek_id(number), left:left_gameweek_id(number)",
    )
    .eq("team_id", teamId));

  const bySeason = new Map<string, SeasonSquad>();

  for (const row of data ?? []) {
    const season = bySeason.get(row.season_id) ?? {
      seasonId: row.season_id,
      seasonName: row.seasons?.name ?? "—",
      seasonNumber: row.seasons?.number ?? 0,
      players: [],
    };

    season.players.push({
      playerId: row.player_id,
      name: row.name,
      position: row.position,
      jerseyNo: row.jersey_no,
      fromGameweek: row.joined?.number ?? null,
      toGameweek: row.left?.number ?? null,
    });

    bySeason.set(row.season_id, season);
  }

  const squads = [...bySeason.values()];
  for (const season of squads) {
    season.players.sort(
      (a, b) => (a.jerseyNo ?? 999) - (b.jerseyNo ?? 999) || a.name.localeCompare(b.name),
    );
  }

  return squads.sort((a, b) => b.seasonNumber - a.seasonNumber);
}
