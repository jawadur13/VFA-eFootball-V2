import { describe, expect, it } from "vitest";
import { levelBuckets, type LevelRow } from "./level-clusters";

function row(over: Partial<LevelRow> & { team_id: string }): LevelRow {
  return {
    standing_id: `s-${over.team_id}`,
    group_id: null,
    points: 10,
    adjustment: 0,
    total_points: 10,
    goal_diff: 0,
    goals_for: 5,
    h2h_pts: 0,
    ...over,
  };
}

const clusters = (rows: LevelRow[]) =>
  levelBuckets(rows).map((members) => members.map((m) => m.team_id));

/**
 * The table ranks on total points (earned plus adjustment), so "level" has to
 * mean level on the total — the same question stage_level_rows and
 * rank_stage_standings ask (audit DATA-5).
 */
describe("levelBuckets", () => {
  it("clubs level on total points but not on pitch points are a tie", () => {
    expect(
      clusters([
        row({ team_id: "a", points: 13, adjustment: -3, total_points: 10 }),
        row({ team_id: "b", points: 10, adjustment: 0, total_points: 10 }),
      ]),
    ).toEqual([["a", "b"]]);
  });

  it("clubs level on pitch points but separated by an adjustment are not", () => {
    expect(
      clusters([
        row({ team_id: "a", points: 10, adjustment: -3, total_points: 7 }),
        row({ team_id: "b", points: 10, adjustment: 0, total_points: 10 }),
      ]),
    ).toEqual([]);
  });

  it("goal difference, goals scored, head-to-head and group all still separate", () => {
    expect(
      clusters([
        row({ team_id: "a" }),
        row({ team_id: "b", goal_diff: 1 }),
        row({ team_id: "c", goals_for: 6 }),
        row({ team_id: "d", h2h_pts: 3 }),
        row({ team_id: "e", group_id: "g2" }),
      ]),
    ).toEqual([]);
  });

  it("keeps every member of a cluster, in the order given", () => {
    expect(
      clusters([
        row({ team_id: "c" }),
        row({ team_id: "x", total_points: 1 }),
        row({ team_id: "a" }),
        row({ team_id: "b" }),
      ]),
    ).toEqual([["c", "a", "b"]]);
  });
});
