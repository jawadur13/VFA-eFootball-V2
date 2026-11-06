import { describe, expect, it } from "vitest";
import { buildAdjustableTables, toExistingAdjustment } from "@/lib/adjustments-view";

const comps = [{ id: "c1", name: "VPL" }];
const row = (
  stage: string,
  group: string | null,
  team: string,
  pts = 3,
  total: number | null = pts,
) => ({
  stage_id: stage,
  group_id: group,
  team_id: team,
  points: pts,
  total_points: total,
  teams: { name: team.toUpperCase() },
});

describe("buildAdjustableTables", () => {
  it("offers a plain stage as one picker named after the stage", () => {
    const tables = buildAdjustableTables(
      comps,
      [{ id: "s1", competition_id: "c1", name: "League", groups: [] }],
      [row("s1", null, "a"), row("s1", null, "b", 1, 0)],
    );
    expect(tables).toHaveLength(1);
    expect(tables[0]).toMatchObject({
      key: "s1|",
      stageId: "s1",
      groupId: null,
      competitionName: "VPL",
      label: "League",
    });
    expect(tables[0].teams.map((t) => t.totalPoints)).toEqual([3, 0]);
  });

  it("splits a group stage into one picker per group, in group order", () => {
    const tables = buildAdjustableTables(
      comps,
      [
        {
          id: "s1",
          competition_id: "c1",
          name: "Groups",
          groups: [
            { id: "gB", name: "B", order: 2 },
            { id: "gA", name: "A", order: 1 },
          ],
        },
      ],
      [row("s1", "gB", "b"), row("s1", "gA", "a")],
    );
    expect(tables.map((t) => t.label)).toEqual(["Groups — A", "Groups — B"]);
    expect(tables.map((t) => t.key)).toEqual(["s1|gA", "s1|gB"]);
  });

  it("skips a table nobody has played in and falls back for a missing total", () => {
    const tables = buildAdjustableTables(
      comps,
      [
        { id: "s1", competition_id: "c1", name: "Empty", groups: null },
        { id: "s2", competition_id: "zz", name: "Other", groups: null },
      ],
      [row("s2", null, "a", 5, null)],
    );
    expect(tables).toHaveLength(1);
    expect(tables[0].competitionName).toBe("—");
    expect(tables[0].teams[0].totalPoints).toBe(5);
  });
});

describe("toExistingAdjustment", () => {
  it("keys the row to its table and tolerates missing joins", () => {
    expect(
      toExistingAdjustment({
        id: "1",
        stage_id: "s",
        group_id: "g",
        points: -3,
        reason: "walkover",
        created_at: "2026-01-01T00:00:00Z",
        teams: null,
        profiles: null,
      }),
    ).toEqual({
      id: "1",
      key: "s|g",
      teamName: "—",
      points: -3,
      reason: "walkover",
      createdAt: "2026-01-01T00:00:00Z",
      by: null,
    });
  });
});
