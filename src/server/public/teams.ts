import "server-only";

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

export type SquadPlayer = {
  id: string;
  name: string;
  position: Position;
  jerseyNo: number | null;
  photoUrl: string | null;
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
  const { data } = await supabase
    .from("teams")
    .select("id, name, short_name, slug, logo_url, status, managers(name)")
    .order("name");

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

export async function getTeamBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.teams, TAG.players);
  const supabase = publicClient();
  const { data } = await supabase
    .from("teams")
    .select(
      "id, name, short_name, slug, logo_url, bio, socials, founded, status, managers(id, name, nickname, photo_url)",
    )
    .eq("slug", slug)
    .maybeSingle();
  return data ?? null;
}

/** The current squad. Retired players are unassigned, so they drop out here. */
export async function getSquad(teamId: string): Promise<SquadPlayer[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.teams, TAG.players);
  const supabase = publicClient();
  const { data } = await supabase
    .from("players")
    .select("id, name, position, jersey_no, photo_url")
    .eq("team_id", teamId)
    .eq("status", "active");

  return sortSquad(
    (data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      position: p.position,
      jerseyNo: p.jersey_no,
      photoUrl: p.photo_url,
    })),
  );
}

export async function getPlayer(id: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.teams, TAG.players);
  const supabase = publicClient();
  const { data } = await supabase
    .from("players")
    .select(
      "id, name, position, jersey_no, photo_url, status, teams(id, name, slug, logo_url)",
    )
    .eq("id", id)
    .maybeSingle();
  return data ?? null;
}

export async function getManager(id: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.teams, TAG.players);
  const supabase = publicClient();
  const { data } = await supabase
    .from("managers")
    .select("id, name, nickname, bio, socials, photo_url, status, teams(name, slug, logo_url)")
    .eq("id", id)
    .maybeSingle();
  return data ?? null;
}
