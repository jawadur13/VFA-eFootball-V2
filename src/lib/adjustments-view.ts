import { tableKey } from "@/lib/standings-view";

/**
 * The pure half of the points-adjustment screen: how stages and groups become
 * the pickers an admin chooses from. `server/admin/adjustments.ts` fetches.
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

export type StageInput = {
  id: string;
  competition_id: string;
  name: string;
  groups: { id: string; name: string; order: number }[] | null;
};

export type StandingInput = {
  stage_id: string;
  group_id: string | null;
  team_id: string;
  points: number;
  total_points: number | null;
  teams: { name: string } | null;
};

/** One picker per stage or group that has a table with someone in it. */
export function buildAdjustableTables(
  competitions: { id: string; name: string }[],
  stages: StageInput[],
  rows: StandingInput[],
): AdjustableTable[] {
  const byTable = new Map<string, AdjustableTable["teams"]>();
  for (const row of rows) {
    const key = tableKey(row.stage_id, row.group_id);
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
      const key = tableKey(stage.id, entry.groupId);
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

export function toExistingAdjustment(row: {
  id: string;
  stage_id: string;
  group_id: string | null;
  points: number;
  reason: string;
  created_at: string;
  teams: { name: string } | null;
  profiles: { display_name: string } | null;
}): ExistingAdjustment {
  return {
    id: row.id,
    key: tableKey(row.stage_id, row.group_id),
    teamName: row.teams?.name ?? "—",
    points: row.points,
    reason: row.reason,
    createdAt: row.created_at,
    by: row.profiles?.display_name ?? null,
  };
}
