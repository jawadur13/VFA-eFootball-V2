import "server-only";

import { must, mustMaybe } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

type Code = Database["public"]["Enums"]["competition_code"];
type Format = Database["public"]["Enums"]["competition_format"];
type CompetitionStatus = Database["public"]["Enums"]["competition_status"];
type StageType = Database["public"]["Enums"]["stage_type"];

export type Competition = {
  id: string;
  seasonId: string;
  code: Code;
  name: string;
  slug: string;
  format: Format;
  status: CompetitionStatus;
  championTeamId: string | null;
};

export type Stage = {
  id: string;
  name: string;
  type: StageType;
  order: number;
  groups: { id: string; name: string; order: number }[];
};

/** Display order of the four competitions. */
const CODE_ORDER: Record<Code, number> = { VPL: 1, VCL: 2, VCC: 3, VSS: 4 };

function toCompetition(row: {
  id: string;
  season_id: string;
  code: Code;
  name: string;
  slug: string;
  format: Format;
  status: CompetitionStatus;
  champion_team_id: string | null;
}): Competition {
  return {
    id: row.id,
    seasonId: row.season_id,
    code: row.code,
    name: row.name,
    slug: row.slug,
    format: row.format,
    status: row.status,
    championTeamId: row.champion_team_id,
  };
}

const COMPETITION_COLUMNS =
  "id, season_id, code, name, slug, format, status, champion_team_id";

export async function listCompetitions(seasonId: string): Promise<Competition[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.competitions);
  const supabase = publicClient();
  const data = must(await supabase
    .from("competitions")
    .select(COMPETITION_COLUMNS)
    .eq("season_id", seasonId));

  return (data ?? [])
    .map(toCompetition)
    .sort((a, b) => CODE_ORDER[a.code] - CODE_ORDER[b.code]);
}

/** Slugs are unique per season, so a competition is addressed by both. */
export async function getCompetition(
  seasonId: string,
  slug: string,
): Promise<Competition | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.competitions);
  const supabase = publicClient();
  const data = mustMaybe(await supabase
    .from("competitions")
    .select(COMPETITION_COLUMNS)
    .eq("season_id", seasonId)
    .eq("slug", slug)
    .maybeSingle());
  return data ? toCompetition(data) : null;
}

export async function getStages(competitionId: string): Promise<Stage[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.competitions);
  const supabase = publicClient();
  const data = must(await supabase
    .from("stages")
    .select("id, name, type, order, groups(id, name, order)")
    .eq("competition_id", competitionId)
    .order("order"));

  return (data ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    type: s.type,
    order: s.order,
    groups: [...(s.groups ?? [])].sort((a, b) => a.order - b.order),
  }));
}

export async function getParticipants(competitionId: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.competitions);
  const supabase = publicClient();
  const data = must(await supabase
    .from("competition_teams")
    .select("team_id, seed, teams(name, slug, logo_url)")
    .eq("competition_id", competitionId));

  return (data ?? [])
    .map((r) => ({
      teamId: r.team_id,
      seed: r.seed,
      name: r.teams?.name ?? "—",
      slug: r.teams?.slug ?? null,
      logoUrl: r.teams?.logo_url ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
