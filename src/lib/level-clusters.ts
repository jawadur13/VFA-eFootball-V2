/**
 * One row of `stage_level_rows` (migration 0012): a club's standing with the
 * numbers the tie-break rules compare.
 */
export type LevelRow = {
  standing_id: string;
  team_id: string;
  group_id: string | null;
  /**
   * Matches played. Not returned by stage_level_rows; the caller joins it from
   * the standings row (`standing_id`).
   */
  played: number;
  /** Earned on the pitch. */
  points: number;
  /** Docked or awarded by an admin. */
  adjustment: number;
  /** What the table ranks on: points + adjustment. */
  total_points: number;
  goal_diff: number;
  goals_for: number;
  h2h_pts: number;
};

/**
 * Clubs the table cannot separate: same group, same total points, goal
 * difference, goals scored and head-to-head. Clusters of two or more, each
 * in the order the rows were given.
 *
 * Clubs that have played nothing are left out. Since 0039 every participant
 * has a row from the start of a stage, all zeros and so all "level"; that is
 * a table that has not started, not a tie for an admin to decide.
 *
 * Total points, not pitch points: `rank_stage_standings` ranks on the total
 * and prunes an override as soon as the totals differ, so keying on `points`
 * showed ties the table did not have and hid the ones a deduction created
 * (audit DATA-5).
 */
export function levelBuckets<T extends LevelRow>(rows: readonly T[]): T[][] {
  const buckets = new Map<string, T[]>();
  for (const row of rows) {
    if (row.played === 0) continue;
    const key = levelKey(row);
    const list = buckets.get(key) ?? [];
    list.push(row);
    buckets.set(key, list);
  }
  return [...buckets.values()].filter((members) => members.length > 1);
}

/** What a cluster shares — stable across renders, so it can be a React key. */
export function levelKey(row: LevelRow): string {
  return `${row.group_id ?? ""}|${row.total_points}|${row.goal_diff}|${row.goals_for}|${row.h2h_pts}`;
}
