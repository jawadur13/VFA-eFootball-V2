import { describe, expect, it } from "vitest";
import { planStatMerge, type StatRow } from "./merge-stats";

const row = (id: string, matchId: string, goals = 0, assists = 0): StatRow => ({
  id,
  matchId,
  goals,
  assists,
});

describe("planStatMerge", () => {
  it("moves rows for matches the keeper has nothing in", () => {
    const plan = planStatMerge([], [row("m1", "match-a", 2, 1)]);
    expect(plan).toEqual({ move: ["m1"], combine: [], drop: [] });
  });

  it("adds the numbers together where both played the same match", () => {
    const plan = planStatMerge(
      [row("k1", "match-a", 2, 0)],
      [row("m1", "match-a", 1, 3)],
    );
    expect(plan.combine).toEqual([{ id: "k1", goals: 3, assists: 3 }]);
    expect(plan.drop).toEqual(["m1"]);
    expect(plan.move).toEqual([]);
  });

  it("never loses a goal that was really scored", () => {
    const keep = [row("k1", "a", 1, 0), row("k2", "b", 0, 2)];
    const merge = [row("m1", "a", 2, 1), row("m2", "c", 3, 0)];
    const plan = planStatMerge(keep, merge);

    const before =
      keep.reduce((sum, r) => sum + r.goals, 0) +
      merge.reduce((sum, r) => sum + r.goals, 0);

    const after =
      // rows that stayed as they were
      keep
        .filter((r) => !plan.combine.some((c) => c.id === r.id))
        .reduce((sum, r) => sum + r.goals, 0) +
      // rows that were combined
      plan.combine.reduce((sum, c) => sum + c.goals, 0) +
      // rows that changed owner
      merge.filter((r) => plan.move.includes(r.id)).reduce((sum, r) => sum + r.goals, 0);

    expect(after).toBe(before);
  });

  it("does nothing when the loser has no statistics at all", () => {
    expect(planStatMerge([row("k1", "a", 1, 1)], [])).toEqual({
      move: [],
      combine: [],
      drop: [],
    });
  });

  it("handles a whole career overlapping", () => {
    const plan = planStatMerge(
      [row("k1", "a"), row("k2", "b"), row("k3", "c")],
      [row("m1", "a"), row("m2", "b"), row("m3", "c")],
    );
    expect(plan.move).toEqual([]);
    expect(plan.drop).toHaveLength(3);
    expect(plan.combine).toHaveLength(3);
  });
});
