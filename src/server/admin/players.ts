import "server-only";

import { authedClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

type Position = Database["public"]["Enums"]["player_position"];

/**
 * Finding a player who may already exist.
 *
 * The whole point of this module is that nobody should have to remember four
 * hundred names. A screen that offers "create" before it offers "here is who
 * already exists" is asking the admin to remember, and at the start of a
 * season, after an auction, they cannot.
 *
 * So every result carries enough to recognise a person — where they are now,
 * which seasons they played, what they did — because "is this the same
 * Haaland?" is a question about a career, not about a spelling.
 */

export type PlayerMatch = {
  id: string;
  name: string;
  disambiguator: string | null;
  position: Position;
  teamId: string | null;
  teamName: string | null;
  /** 1 is an exact key match; below that is trigram similarity. */
  score: number;
  seasons: string[];
  goals: number;
  assists: number;
};

/** Anything at or above this is close enough to be worth a second look. */
export const NEAR_MATCH = 0.4;

/** An exact match on the normalised key — the same person, however spelled. */
export const EXACT = 1;

export async function findPlayers(term: string, limit = 12): Promise<PlayerMatch[]> {
  const trimmed = term.trim();
  if (trimmed.length < 2) return [];

  const supabase = await authedClient();

  const { data: found } = await supabase.rpc("find_players", {
    term: trimmed,
    limit_to: limit,
  });

  /*
    The type generator describes every function's return as `Json`, because it
    reads the catalogue rather than the function body. The shape is fixed by
    the migration's `returns table (...)`, so it is written out once here.
  */
  type FindRow = {
    id: string;
    name: string;
    disambiguator: string | null;
    position: Position;
    team_id: string | null;
    score: number;
  };

  const rows = (found ?? []) as unknown as FindRow[];
  if (rows.length === 0) return [];

  const ids = rows.map((row) => row.id);

  /*
    Clubs, seasons and totals for the shortlist only. A join in `find_players`
    would have made the function harder to read and would have run over every
    player rather than the dozen that came back.
  */
  const [{ data: teams }, { data: stats }, { data: history }] = await Promise.all([
    supabase.from("teams").select("id, name"),
    supabase
      .from("player_match_stats")
      .select("player_id, goals, assists")
      .in("player_id", ids),
    supabase
      .from("roster_memberships")
      .select("player_id, seasons(name, number)")
      .in("player_id", ids),
  ]);

  const teamName = new Map((teams ?? []).map((team) => [team.id, team.name]));

  const totals = new Map<string, { goals: number; assists: number }>();
  for (const row of stats ?? []) {
    const current = totals.get(row.player_id) ?? { goals: 0, assists: 0 };
    current.goals += row.goals;
    current.assists += row.assists;
    totals.set(row.player_id, current);
  }

  const seasons = new Map<string, Map<number, string>>();
  for (const row of history ?? []) {
    if (!row.seasons) continue;
    const forPlayer = seasons.get(row.player_id) ?? new Map<number, string>();
    forPlayer.set(row.seasons.number, row.seasons.name);
    seasons.set(row.player_id, forPlayer);
  }

  return rows.map((row) => {
    const total = totals.get(row.id) ?? { goals: 0, assists: 0 };
    const played = [...(seasons.get(row.id)?.entries() ?? [])]
      .sort(([a], [b]) => a - b)
      .map(([, name]) => name);

    return {
      id: row.id,
      name: row.name,
      disambiguator: row.disambiguator,
      position: row.position,
      teamId: row.team_id,
      teamName: row.team_id ? (teamName.get(row.team_id) ?? null) : null,
      score: Number(row.score),
      seasons: played,
      goals: total.goals,
      assists: total.assists,
    };
  });
}

/**
 * One line describing a player, for a search result or an import preview.
 *
 * "free agent · Seasons 06–07 · 24 goals" — the three facts that let somebody
 * say "yes, that is him" without opening anything.
 */
export function describePlayer(player: PlayerMatch): string {
  const where = player.teamName ?? "free agent";
  const when =
    player.seasons.length === 0
      ? "no season yet"
      : player.seasons.length === 1
        ? player.seasons[0]
        : `${player.seasons[0]}–${player.seasons[player.seasons.length - 1]}`;

  const did =
    player.goals === 0 && player.assists === 0
      ? null
      : `${player.goals} goal${player.goals === 1 ? "" : "s"}, ${player.assists} assist${
          player.assists === 1 ? "" : "s"
        }`;

  return [where, when, did].filter(Boolean).join(" · ");
}

/**
 * Pairs of players who look like the same person.
 *
 * Offered as suggestions, never acted on: the admin merges, and the screen
 * only points. Similarity alone cannot tell two brothers from one man typed
 * twice.
 */
export async function suggestDuplicates(limit = 20) {
  const supabase = await authedClient();

  const { data } = await supabase
    .from("players")
    .select("id, name, disambiguator, team_id, status")
    .order("name");

  const players = data ?? [];
  const pairs: { a: (typeof players)[number]; b: (typeof players)[number] }[] = [];

  /*
    Compared here rather than in SQL because the set is small — a few hundred
    names — and because the rule is one somebody has to be able to read: the
    same letters in the same order, ignoring case, spaces and punctuation, or
    one name entirely contained in the other.
  */
  const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = key(players[i].name);
      const b = key(players[j].name);
      if (a.length < 4 || b.length < 4) continue;
      if (a === b || a.includes(b) || b.includes(a)) {
        pairs.push({ a: players[i], b: players[j] });
        if (pairs.length >= limit) return pairs;
      }
    }
  }

  return pairs;
}
