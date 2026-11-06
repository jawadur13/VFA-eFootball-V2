import "server-only";

import { must, mustMaybe } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";
import { publicClient } from "@/server/db";

/**
 * Player of the week, and player of the tournament.
 *
 * Both are one admin naming one player for a stretch of football, so they are
 * one table and one shape here. The name is the one the player carried when
 * the award was given — a rename never rewrites what happened, which is the
 * rule the honours board has always followed.
 */

export type PlayerAward = {
  playerId: string;
  playerName: string;
  teamId: string | null;
  teamName: string | null;
  teamSlug: string | null;
  note: string | null;
};

type Row = {
  player_id: string;
  subject_name: string;
  team_id: string | null;
  club_name: string | null;
  note: string | null;
  teams: { name: string; slug: string } | null;
};

function toAward(row: Row): PlayerAward {
  return {
    playerId: row.player_id,
    playerName: row.subject_name,
    teamId: row.team_id,
    // The club's name when the award was given (0038); older awards fall back
    // to the club's name today.
    teamName: row.club_name ?? row.teams?.name ?? null,
    teamSlug: row.teams?.slug ?? null,
    note: row.note,
  };
}

const SELECT = "player_id, subject_name, team_id, club_name, note, teams(name, slug)";

/** The award for one Gameweek, if one has been given. */
export async function getGameweekAward(gameweekId: string): Promise<PlayerAward | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.gameweeks, TAG.honours);

  const data = mustMaybe(await publicClient()
    .from("player_awards")
    .select(SELECT)
    .eq("gameweek_id", gameweekId)
    .maybeSingle());

  return data ? toAward(data as Row) : null;
}

/**
 * Every Gameweek's winner in a season, by Gameweek id.
 *
 * The calendar shows all of them at once, and a query per Gameweek would be
 * thirty-odd round trips for a page that is one list.
 */
export async function getSeasonGameweekAwards(
  seasonId: string,
): Promise<Map<string, PlayerAward>> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.gameweeks, TAG.honours);

  const data = must(await publicClient()
    .from("player_awards")
    .select(`gameweek_id, ${SELECT}, gameweeks!inner(season_id)`)
    .eq("gameweeks.season_id", seasonId));

  const byGameweek = new Map<string, PlayerAward>();
  for (const row of (data ?? []) as (Row & { gameweek_id: string })[]) {
    byGameweek.set(row.gameweek_id, toAward(row));
  }
  return byGameweek;
}

/** The award for one competition, if that tournament has finished with one. */
export async function getCompetitionAward(
  competitionId: string,
): Promise<PlayerAward | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.competitions, TAG.honours);

  const data = mustMaybe(await publicClient()
    .from("player_awards")
    .select(SELECT)
    .eq("competition_id", competitionId)
    .maybeSingle());

  return data ? toAward(data as Row) : null;
}

/**
 * Every player of the tournament there has ever been, by competition id.
 *
 * The honours board reads every season at once, so this does too — the table
 * holds one row per competition and will for years before it is worth paging.
 */
export async function getAllCompetitionAwards(): Promise<Map<string, PlayerAward>> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.competitions, TAG.honours);

  const data = must(await publicClient()
    .from("player_awards")
    .select("competition_id, player_id, subject_name, team_id, note, teams(name, slug)")
    .eq("kind", "player_of_the_tournament"));

  const byCompetition = new Map<string, PlayerAward>();
  for (const row of (data ?? []) as (Row & { competition_id: string | null })[]) {
    if (row.competition_id) byCompetition.set(row.competition_id, toAward(row));
  }
  return byCompetition;
}

/** How many of each a player has won, ever — the counts on their page. */
export async function getPlayerAwardCounts(
  playerId: string,
): Promise<{ week: number; tournament: number }> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.honours, TAG.players);

  const data = must(await publicClient()
    .from("player_awards")
    .select("kind")
    .eq("player_id", playerId));

  let week = 0;
  let tournament = 0;
  for (const row of data ?? []) {
    if (row.kind === "player_of_the_week") week++;
    else tournament++;
  }
  return { week, tournament };
}
