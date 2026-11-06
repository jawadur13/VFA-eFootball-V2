import "server-only";

import { authedClient } from "@/server/db";
import { must } from "@/server/public/must";
import { fetchAll } from "@/server/public/paged";
import { levelBuckets, levelKey, type LevelRow } from "@/lib/level-clusters";

/**
 * Teams the database cannot separate (D19–D21).
 *
 * Points, goal difference, goals scored and head-to-head are all applied
 * first; whatever is still level after that is a genuine tie, and the admin
 * decides the order. The head-to-head rule itself lives in SQL
 * (`stage_level_rows`, migration 0008) so this and the ranking pass can never
 * disagree about who is level.
 */

export type LevelTeam = {
  teamId: string;
  name: string;
  logoUrl: string | null;
  /** Total points (pitch points plus any adjustment) — what the table shows. */
  points: number;
  goalDiff: number;
  goalsFor: number;
  h2hPts: number;
  /** The admin's chosen position, if one has been set. */
  position: number | null;
};

export type LevelCluster = {
  /** Stable across renders: the stage, the group and the numbers they share. */
  key: string;
  stageId: string;
  groupId: string | null;
  competitionName: string;
  competitionSlug: string;
  stageName: string;
  groupName: string | null;
  /** Total points, shared by every club in the cluster. */
  points: number;
  goalDiff: number;
  goalsFor: number;
  h2hPts: number;
  teams: LevelTeam[];
  resolved: boolean;
};

export async function findLevelClusters(seasonId: string): Promise<LevelCluster[]> {
  const supabase = await authedClient();

  /*
    Every read throws on failure (must / fetchAll). An empty answer here means
    "no ties to decide", which the overview shows as all clear — so a failed
    read must never look like one.
  */
  const competitions = must(
    await supabase.from("competitions").select("id, name, slug").eq("season_id", seasonId),
  );
  if (competitions.length === 0) return [];

  const stages = must(
    await supabase
      .from("stages")
      .select("id, competition_id, name, order")
      .in(
        "competition_id",
        competitions.map((c) => c.id),
      )
      .neq("type", "knockout")
      .order("order"),
  );
  if (stages.length === 0) return [];

  const stageIds = stages.map((s) => s.id);

  const [groupsRes, overridesRes, standings] = await Promise.all([
    supabase.from("groups").select("id, stage_id, name").in("stage_id", stageIds),
    supabase
      .from("standings_overrides")
      .select("stage_id, group_id, team_id, position")
      .in("stage_id", stageIds),
    // stage_level_rows has no `played`; levelBuckets needs it to leave out
    // clubs that have not started (0039 seeds them as all-zero rows). Paged:
    // a season's standings can pass PostgREST's 1000-row cap.
    fetchAll((from, to) =>
      supabase
        .from("standings")
        .select("stage_id, group_id, team_id, played")
        .in("stage_id", stageIds)
        .order("id")
        .range(from, to),
    ),
  ]);
  const groups = must(groupsRes);
  const overrides = must(overridesRes);
  // Keyed by club, not by standings id: a rebuild between this read and the
  // rpc below replaces every id but not who is in the table.
  const clubKey = (stageId: string, groupId: string | null, teamId: string) =>
    `${stageId}|${groupId ?? ""}|${teamId}`;
  const playedByClub = new Map(
    standings.map((s) => [clubKey(s.stage_id, s.group_id, s.team_id), s.played]),
  );

  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const overridePosition = new Map(
    overrides.map((o) => [`${o.stage_id}|${o.group_id ?? ""}|${o.team_id}`, o.position]),
  );
  const competitionById = new Map(competitions.map((c) => [c.id, c]));

  const clusters: LevelCluster[] = [];
  const teamIds = new Set<string>();

  for (const stage of stages) {
    const data = must(await supabase.rpc("stage_level_rows", { p_stage_id: stage.id }));
    const rows = (data as unknown as Omit<LevelRow, "played">[]).map(
      (row): LevelRow => ({
        ...row,
        // Unknown (a club that joined the table after the read) counts as
        // played: showing a tie that is not one is better than hiding one.
        played: playedByClub.get(clubKey(stage.id, row.group_id, row.team_id)) ?? 1,
      }),
    );
    if (rows.length === 0) continue;

    // Level on total points, the number the table ranks on (DATA-5).
    for (const members of levelBuckets(rows)) {
      const key = levelKey(members[0]);
      const competition = competitionById.get(stage.competition_id);
      if (!competition) continue;

      const first = members[0];
      for (const member of members) teamIds.add(member.team_id);

      clusters.push({
        key: `${stage.id}|${key}`,
        stageId: stage.id,
        groupId: first.group_id,
        competitionName: competition.name,
        competitionSlug: competition.slug,
        stageName: stage.name,
        groupName: first.group_id ? (groupName.get(first.group_id) ?? null) : null,
        points: first.total_points,
        goalDiff: first.goal_diff,
        goalsFor: first.goals_for,
        h2hPts: first.h2h_pts,
        teams: members.map((member) => ({
          teamId: member.team_id,
          name: "",
          logoUrl: null,
          points: member.total_points,
          goalDiff: member.goal_diff,
          goalsFor: member.goals_for,
          h2hPts: member.h2h_pts,
          position:
            overridePosition.get(
              `${stage.id}|${member.group_id ?? ""}|${member.team_id}`,
            ) ?? null,
        })),
        resolved: false,
      });
    }
  }

  if (clusters.length === 0) return [];

  const teams = must(
    await supabase.from("teams").select("id, name, logo_url").in("id", [...teamIds]),
  );
  const teamById = new Map(teams.map((t) => [t.id, t]));

  for (const cluster of clusters) {
    for (const team of cluster.teams) {
      const row = teamById.get(team.teamId);
      team.name = row?.name ?? "—";
      team.logoUrl = row?.logo_url ?? null;
    }
    // Show them in the order the table currently uses: the admin's decision
    // where there is one, otherwise alphabetically, which is what SQL falls
    // back to.
    cluster.teams.sort(
      (a, b) =>
        (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER) ||
        a.name.localeCompare(b.name),
    );
    cluster.resolved = cluster.teams.every((t) => t.position !== null);
  }

  return clusters.sort(
    (a, b) =>
      a.competitionName.localeCompare(b.competitionName) ||
      a.stageName.localeCompare(b.stageName) ||
      (a.groupName ?? "").localeCompare(b.groupName ?? "") ||
      b.points - a.points,
  );
}
