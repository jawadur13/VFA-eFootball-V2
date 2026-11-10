import "server-only";

import { must, mustMaybe } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import type { Database } from "@/lib/database.types";
import {
  finalsByCompetition,
  toFinalCandidate,
  toSeasonFinal,
  type RawFinalRow,
  type SeasonFinal,
} from "@/lib/season-finals";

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

export type { SeasonFinal } from "@/lib/season-finals";

/**
 * The final of every knockout competition in a season, by competition id.
 *
 * Found with the rule the close dialog proposes a champion by, so a "final"
 * link and the crowned champion cannot disagree. A league has no final and a
 * bracket the rule cannot read has none either; those simply have no entry.
 * Reads the same rows `getCompetitionMatches` does, so it is tagged the same
 * way: any match or competition write that moves a bracket expires it.
 */
export async function getSeasonFinals(seasonId: string): Promise<Map<string, SeasonFinal>> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.competitions, TAG.matches);
  const supabase = publicClient();
  const data = must(await supabase
    .from("matches")
    .select(
      `id, competition_id, status, home_score, away_score, home_pens, away_pens, winner_team_id,
       home_team_id, away_team_id, next_match_id, bracket_slot, is_two_legged,
       tie_id, leg, decider_match_id,
       competitions!inner(season_id),
       stages!inner(id, order, type),
       rounds(number, label),
       home:home_team_id(name, slug, logo_url),
       away:away_team_id(name, slug, logo_url)`,
    )
    .eq("competitions.season_id", seasonId)
    .eq("stages.type", "knockout"));

  const candidates = ((data ?? []) as unknown as RawFinalRow[]).map(toFinalCandidate);

  const out = new Map<string, SeasonFinal>();
  for (const [competitionId, final] of finalsByCompetition(candidates)) {
    out.set(competitionId, toSeasonFinal(competitionId, final.raw));
  }
  return out;
}

/**
 * A stage's type and its rounds, for the match page's "Semi-final → Final".
 *
 * `rounds` rows are written by the same admin actions that tag
 * `TAGS_FOR_TABLE.rounds` (competitions, matches), so both are tagged here.
 */
export async function getStageRounds(
  stageId: string,
): Promise<{ type: StageType | null; rounds: { number: number; label: string | null }[] }> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.competitions, TAG.matches);
  const supabase = publicClient();
  const [stageRes, roundsRes] = await Promise.all([
    supabase.from("stages").select("type").eq("id", stageId).maybeSingle(),
    supabase.from("rounds").select("number, label").eq("stage_id", stageId).order("number"),
  ]);
  const stage = mustMaybe(stageRes);
  const rounds = must(roundsRes);
  return {
    type: stage?.type ?? null,
    rounds: (rounds ?? []).map((r) => ({ number: r.number, label: r.label })),
  };
}
