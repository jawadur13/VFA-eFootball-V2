import "server-only";

import { authedClient } from "@/server/db";

/**
 * Points an admin has docked or awarded (rulebook §15.2).
 *
 * Only a stage that keeps a table can carry one — league, group and swiss. A
 * knockout stage has no standings, so there is nothing to adjust and the
 * pickers never offer it.
 */

export type AdjustableTable = {
  /** Stable across a stage and one of its groups. */
  key: string;
  stageId: string;
  groupId: string | null;
  competitionName: string;
  label: string;
  teams: { id: string; name: string; points: number; totalPoints: number }[];
};

export type ExistingAdjustment = {
  id: string;
  key: string;
  teamName: string;
  points: number;
  reason: string;
  createdAt: string;
  by: string | null;
};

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

  const byTable = new Map<string, AdjustableTable["teams"]>();
  for (const row of rows ?? []) {
    const key = `${row.stage_id}|${row.group_id ?? ""}`;
    const list = byTable.get(key) ?? [];
    list.push({
      id: row.team_id,
      name: row.teams?.name ?? "—",
      points: row.points,
      totalPoints: row.total_points ?? row.points,
    });
    byTable.set(key, list);
  }

  const competitionName = new Map(competitions.map((c) => [c.id, c.name]));
  const tables: AdjustableTable[] = [];

  for (const stage of stages) {
    const groups = [...(stage.groups ?? [])].sort((a, b) => a.order - b.order);
    const entries: { groupId: string | null; label: string }[] =
      groups.length > 0
        ? groups.map((group) => ({
            groupId: group.id,
            label: `${stage.name} — ${group.name}`,
          }))
        : [{ groupId: null, label: stage.name }];

    for (const entry of entries) {
      const key = `${stage.id}|${entry.groupId ?? ""}`;
      const teams = byTable.get(key) ?? [];
      // A table nobody has played in yet has nothing to dock.
      if (teams.length === 0) continue;
      tables.push({
        key,
        stageId: stage.id,
        groupId: entry.groupId,
        competitionName: competitionName.get(stage.competition_id) ?? "—",
        label: entry.label,
        teams,
      });
    }
  }

  return tables;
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

  return (data ?? []).map((row) => ({
    id: row.id,
    key: `${row.stage_id}|${row.group_id ?? ""}`,
    teamName: row.teams?.name ?? "—",
    points: row.points,
    reason: row.reason,
    createdAt: row.created_at,
    by: row.profiles?.display_name ?? null,
  }));
}
