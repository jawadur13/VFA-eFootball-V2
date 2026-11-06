import "server-only";

import { authedClient } from "@/server/db";
import {
  buildAdjustableTables,
  toExistingAdjustment,
  type AdjustableTable,
  type ExistingAdjustment,
} from "@/lib/adjustments-view";

/**
 * Points an admin has docked or awarded (rulebook §15.2).
 *
 * Only a stage that keeps a table can carry one — league, group and swiss. A
 * knockout stage has no standings, so there is nothing to adjust and the
 * pickers never offer it.
 */

export type { AdjustableTable, ExistingAdjustment } from "@/lib/adjustments-view";

export async function listAdjustableTables(
  seasonId: string,
): Promise<AdjustableTable[]> {
  const supabase = await authedClient();

  const { data: competitions } = await supabase
    .from("competitions")
    .select("id, name")
    .eq("season_id", seasonId);
  if (!competitions || competitions.length === 0) return [];

  const { data: stages } = await supabase
    .from("stages")
    .select("id, competition_id, name, order, groups(id, name, order)")
    .in(
      "competition_id",
      competitions.map((c) => c.id),
    )
    // A knockout stage has no table to adjust.
    .neq("type", "knockout")
    .order("order");
  if (!stages || stages.length === 0) return [];

  const { data: rows } = await supabase
    .from("standings")
    .select("stage_id, group_id, team_id, points, total_points, teams(name)")
    .in(
      "stage_id",
      stages.map((s) => s.id),
    )
    .order("rank");

  return buildAdjustableTables(competitions, stages, rows ?? []);
}

export async function listAdjustments(
  seasonId: string,
): Promise<ExistingAdjustment[]> {
  const supabase = await authedClient();

  const { data: competitions } = await supabase
    .from("competitions")
    .select("id")
    .eq("season_id", seasonId);
  if (!competitions || competitions.length === 0) return [];

  const { data: stages } = await supabase
    .from("stages")
    .select("id")
    .in(
      "competition_id",
      competitions.map((c) => c.id),
    );
  if (!stages || stages.length === 0) return [];

  const { data } = await supabase
    .from("standings_adjustments")
    .select("id, stage_id, group_id, points, reason, created_at, teams(name), profiles(display_name)")
    .in(
      "stage_id",
      stages.map((s) => s.id),
    )
    .order("created_at", { ascending: false });

  return (data ?? []).map(toExistingAdjustment);
}
