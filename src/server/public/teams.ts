import "server-only";

import { must, mustMaybe } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

type Position = Database["public"]["Enums"]["player_position"];

export type TeamSummary = {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  logoUrl: string | null;
  managerName: string | null;
  retired: boolean;
};

/** A player as the directory shows them — a squad player plus their club. */
export type DirectoryEntry = {
  id: string;
  name: string;
  position: Position;
  jerseyNo: number | null;
  captainRank: number | null;
  photoUrl: string | null;
  clubName: string | null;
  clubSlug: string | null;
  clubLogo: string | null;
};

export type SquadPlayer = {
  id: string;
  name: string;
  position: Position;
  jerseyNo: number | null;
  photoUrl: string | null;
  /** 1 captain, 2 vice captain, 3–5 after them. Null for everyone else. */
  captainRank: number | null;
};

const POSITION_ORDER: Record<Position, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };

export function sortSquad(players: SquadPlayer[]): SquadPlayer[] {
  return [...players].sort((a, b) => {
    const pos = POSITION_ORDER[a.position] - POSITION_ORDER[b.position];
    if (pos !== 0) return pos;
    return (a.jerseyNo ?? 999) - (b.jerseyNo ?? 999);
  });
}

/** The club directory. Retired clubs stay listed but are marked (D30). */
export async function listTeams(): Promise<TeamSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.teams, TAG.players);
  const supabase = publicClient();
  const data = must(await supabase
    .from("teams")
    .select("id, name, short_name, slug, logo_url, status, managers(name)")
    .order("name"));

  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    shortName: t.short_name,
    slug: t.slug,
    logoUrl: t.logo_url,
    managerName: t.managers?.name ?? null,
    retired: t.status === "retired",
  }));
}

/**
 * Every player in the league, for `/players`.
 *
 * The whole set in one read, filtered and paged in the page. At 338 players
 * that is a few hundred short rows — far less than the club pages already
 * fetch — and it buys ordering by club, which the database cannot do from
 * here: PostgREST orders embedded rows, not parent rows, so `teams(name)`
 * cannot be an `order by` (the same wall `/admin/matches` hit).
 *
 * Retired players are left out. A player without a club is not retired — they
 * are a free agent, and they belong in a directory more than most.
 */
export async function listPlayers(): Promise<DirectoryEntry[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.players, TAG.teams);
  const supabase = publicClient();
  const data = must(await supabase
    .from("players")
    .select("id, name, position, jersey_no, photo_url, captain_rank, teams(name, slug, logo_url)")
    .eq("status", "active")
    .order("name"));

  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    position: p.position,
    jerseyNo: p.jersey_no,
    captainRank: p.captain_rank,
    photoUrl: p.photo_url,
    clubName: p.teams?.name ?? null,
    clubSlug: p.teams?.slug ?? null,
    clubLogo: p.teams?.logo_url ?? null,
  }));
}

export type ManagerSummary = {
  id: string;
  name: string;
  nickname: string | null;
  photoUrl: string | null;
  retired: boolean;
  clubName: string | null;
  clubSlug: string | null;
  clubLogo: string | null;
};

/**
 * Every manager, for `/managers`.
 *
 * Read from `teams` rather than from `managers`, because the link lives on the
 * club — `teams.manager_id` — and a left join the other way is not something
 * PostgREST will give from the managers side. So: all managers, then the clubs,
 * then joined here.
 */
export async function listManagers(): Promise<ManagerSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.managers, TAG.teams);
  const supabase = publicClient();

  const [managersRes, clubsRes] = await Promise.all([
    supabase.from("managers").select("id, name, nickname, photo_url, status").order("name"),
    supabase.from("teams").select("name, slug, logo_url, manager_id").not("manager_id", "is", null),
  ]);
  const managers = must(managersRes);
  const clubs = must(clubsRes);

  const clubOf = new Map((clubs ?? []).map((c) => [c.manager_id as string, c]));

  return (managers ?? []).map((m) => {
    const club = clubOf.get(m.id);
    return {
      id: m.id,
      name: m.name,
      nickname: m.nickname,
      photoUrl: m.photo_url,
      retired: m.status === "retired",
      clubName: club?.name ?? null,
      clubSlug: club?.slug ?? null,
      clubLogo: club?.logo_url ?? null,
    };
  });
}

export async function getTeamBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.teams, TAG.players);
  const supabase = publicClient();
  const data = mustMaybe(await supabase
    .from("teams")
    .select(
      "id, name, short_name, slug, logo_url, bio, socials, founded, status, managers(id, name, nickname, photo_url)",
    )
    .eq("slug", slug)
    .maybeSingle());
  return data ?? null;
}

/** The current squad. Retired players are unassigned, so they drop out here. */
export async function getSquad(teamId: string): Promise<SquadPlayer[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.teams, TAG.players);
  const supabase = publicClient();
  const data = must(await supabase
    .from("players")
    .select("id, name, position, jersey_no, photo_url, captain_rank")
    .eq("team_id", teamId)
    .eq("status", "active"));

  return sortSquad(
    (data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      position: p.position,
      jerseyNo: p.jersey_no,
      photoUrl: p.photo_url,
      captainRank: p.captain_rank,
    })),
  );
}

export async function getPlayer(id: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.teams, TAG.players);
  const supabase = publicClient();
  const data = mustMaybe(await supabase
    .from("players")
    .select(
      "id, name, position, jersey_no, photo_url, status, teams(id, name, slug, logo_url)",
    )
    .eq("id", id)
    .maybeSingle());
  return data ?? null;
}

export async function getManager(id: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.teams, TAG.players);
  const supabase = publicClient();
  const data = mustMaybe(await supabase
    .from("managers")
    .select(
      "id, name, nickname, bio, socials, photo_url, status, teams(name, slug, logo_url)",
    )
    .eq("id", id)
    .maybeSingle());
  return data ?? null;
}

// Club history, past managers and season squads live in club-history.ts.
export * from "./club-history";
