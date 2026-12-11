import "server-only";

import { must } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";
import { publicClient } from "@/server/db";
import { getAllResults, type PublicMatch } from "@/server/public/matches";
import { fetchAll } from "@/server/public/paged";
import { onlyGames } from "@/server/public/only-games";
import {
  allTimeLeaders,
  type AllTimeLeaders,
  type AllTimeStatRow,
  type MotmRow,
} from "@/server/public/all-time-agg";

/**
 * Everything VFA has ever done, counted once.
 *
 * One pass over every played match rather than a query per record. Six hundred
 * rows is nothing to hold, and the alternative — eight aggregate queries that
 * each scan the same table — would be slower and would let two records
 * disagree if one of them ever drifted.
 *
 * Counted from matches rather than summed from the standings tables, for the
 * reason in `getClubHistory`: a knockout stage has no table, so a sum of tables
 * would silently lose every cup match ever played.
 */

export type ClubTotals = {
  teamId: string;
  name: string;
  slug: string | null;
  logo: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  winRate: number;
  homePlayed: number;
  homeWon: number;
  homeRate: number;
  awayPlayed: number;
  awayWon: number;
  awayRate: number;
  trophies: number;
  runnerUps: number;
};

export type SeasonTotals = {
  slug: string;
  name: string;
  number: number;
  matches: number;
  goals: number;
  goalsPerMatch: number;
};

export type Records = {
  coverage: {
    seasons: number;
    matches: number;
    goals: number;
    clubs: number;
    goalsPerMatch: number;
  };
  clubs: ClubTotals[];
  seasons: SeasonTotals[];
  /** Seasons the site knows about whose results did not survive — see below. */
  gaps: { name: string; slug: string }[];
  biggestWin: PublicMatch | null;
  highestScoring: PublicMatch | null;
};

/**
 * How many matches a club must have played to appear in a rate table.
 *
 * Without a floor, a club that played four and won three tops every "best"
 * list and tells you nothing. Twenty is about two campaigns.
 */
export const MIN_PLAYED = 20;

/** The same floor for a home or away split, which is half the matches. */
export const MIN_SIDE = 10;

type AwardRow = { kind: string; team_id: string | null };

export async function getRecords(): Promise<Records> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches, TAG.teams, TAG.honours, TAG.seasons);

  const supabase = publicClient();

  const [matches, awardsRes, seasonsRes] = await Promise.all([
    getAllResults(),
    supabase.from("season_awards").select("kind, team_id"),
    supabase.from("seasons").select("name, slug, number, status").order("number"),
  ]);
  const awards = must(awardsRes);
  const allSeasons = must(seasonsRes);

  const clubs = new Map<string, ClubTotals>();
  const seasons = new Map<string, SeasonTotals>();

  let goals = 0;
  let played = 0;
  let biggestWin: PublicMatch | null = null;
  let highestScoring: PublicMatch | null = null;

  const margin = (m: PublicMatch) => Math.abs((m.homeScore ?? 0) - (m.awayScore ?? 0));
  const total = (m: PublicMatch) => (m.homeScore ?? 0) + (m.awayScore ?? 0);

  const club = (
    id: string,
    name: string | null,
    slug: string | null,
    logo: string | null,
  ) => {
    let row = clubs.get(id);
    if (!row) {
      row = {
        teamId: id,
        name: name ?? "Unknown club",
        slug,
        logo,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDiff: 0,
        winRate: 0,
        homePlayed: 0,
        homeWon: 0,
        homeRate: 0,
        awayPlayed: 0,
        awayWon: 0,
        awayRate: 0,
        trophies: 0,
        runnerUps: 0,
      };
      clubs.set(id, row);
    }
    return row;
  };

  for (const match of matches) {
    // A played match with no score on record counts for nothing but its date.
    if (match.homeScore === null || match.awayScore === null) continue;
    if (!match.homeTeamId || !match.awayTeamId) continue;

    played++;
    goals += total(match);

    if (match.seasonSlug) {
      const season = seasons.get(match.seasonSlug) ?? {
        slug: match.seasonSlug,
        name: match.seasonName ?? match.seasonSlug,
        number: match.seasonNumber ?? 0,
        matches: 0,
        goals: 0,
        goalsPerMatch: 0,
      };
      season.matches++;
      season.goals += total(match);
      seasons.set(match.seasonSlug, season);
    }

    const home = club(match.homeTeamId, match.homeName, match.homeSlug, match.homeLogo);
    const away = club(match.awayTeamId, match.awayName, match.awaySlug, match.awayLogo);

    home.played++;
    away.played++;
    home.homePlayed++;
    away.awayPlayed++;
    home.goalsFor += match.homeScore;
    home.goalsAgainst += match.awayScore;
    away.goalsFor += match.awayScore;
    away.goalsAgainst += match.homeScore;

    if (match.homeScore > match.awayScore) {
      home.won++;
      home.homeWon++;
      away.lost++;
    } else if (match.awayScore > match.homeScore) {
      away.won++;
      away.awayWon++;
      home.lost++;
    } else {
      home.drawn++;
      away.drawn++;
    }

    if (!biggestWin || margin(match) > margin(biggestWin)) biggestWin = match;
    if (!highestScoring || total(match) > total(highestScoring)) highestScoring = match;
  }

  for (const award of (awards ?? []) as AwardRow[]) {
    const row = award.team_id ? clubs.get(award.team_id) : null;
    if (!row) continue;
    if (award.kind === "champion") row.trophies++;
    else if (award.kind === "runner_up") row.runnerUps++;
  }

  const rate = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

  for (const row of clubs.values()) {
    row.goalDiff = row.goalsFor - row.goalsAgainst;
    row.winRate = rate(row.won, row.played);
    row.homeRate = rate(row.homeWon, row.homePlayed);
    row.awayRate = rate(row.awayWon, row.awayPlayed);
  }

  for (const season of seasons.values()) {
    season.goalsPerMatch = season.matches > 0 ? season.goals / season.matches : 0;
  }

  /*
    A season with a champion and no matches is not a bug: Season 02's results
    did not survive. Saying so is better than letting the played-season count
    here quietly contradict the longer list on the seasons page.
  */
  const gaps = (allSeasons ?? [])
    // An upcoming season has no results yet, which is not the same as lost ones.
    .filter((season) => season.status !== "upcoming" && !seasons.has(season.slug))
    .map((season) => ({ name: season.name, slug: season.slug }));

  return {
    coverage: {
      seasons: seasons.size,
      matches: played,
      goals,
      clubs: clubs.size,
      goalsPerMatch: played > 0 ? goals / played : 0,
    },
    clubs: [...clubs.values()],
    seasons: [...seasons.values()].sort((a, b) => b.number - a.number),
    gaps,
    biggestWin,
    highestScoring,
  };
}

/**
 * The all-time player leaderboards: most goals, most assists, most man of the
 * match awards, every season added together.
 *
 * Read from the raw stat rows, paged, for the reason in `getLeaderboard`: the
 * views cannot say which club a player did it for. Cached for days, so the page
 * pays for this once after each result rather than on every view.
 */
export async function getAllTimePlayers(): Promise<AllTimeLeaders> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.stats, TAG.matches, TAG.players, TAG.teams);

  const supabase = publicClient();

  const [stats, motm] = await Promise.all([
    fetchAll<AllTimeStatRow>((from, to) =>
      supabase
        .from("player_match_stats")
        .select(
          "player_id, goals, assists, players(name), teams(id, name, slug, logo_url), matches(created_at), competitions(seasons(name, slug, number))",
        )
        .order("id", { ascending: true })
        .range(from, to),
    ),
    // Games, not ties, as on the season leaderboard.
    fetchAll<MotmRow>((from, to) =>
      onlyGames(
        supabase
          .from("matches")
          .select(
            "motm_player_id, motm:players!matches_motm_player_id_fkey(name, teams(id, name, slug, logo_url))",
          ),
      )
        .eq("status", "played")
        .not("motm_player_id", "is", null)
        .order("id", { ascending: true })
        .range(from, to),
    ),
  ]);

  return allTimeLeaders(stats, motm);
}
