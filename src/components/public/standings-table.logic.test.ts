import { describe, expect, it } from "vitest";
import {
  formatGoalDiff,
  tableHighlights,
  tablesGridClass,
  type HighlightRow,
} from "./standings-table.logic";

const row = (over: Partial<HighlightRow>): HighlightRow => ({
  teamId: "a",
  teamName: "A",
  played: 5,
  goalsFor: 5,
  goalsAgainst: 5,
  form: [],
  ...over,
});

describe("formatGoalDiff", () => {
  it("signs positives, leaves zero and negatives", () => {
    expect(formatGoalDiff(4)).toBe("+4");
    expect(formatGoalDiff(0)).toBe("0");
    expect(formatGoalDiff(-3)).toBe("−3");
  });
});

describe("tablesGridClass", () => {
  it("is one column for a single table and two-up on very wide screens for groups", () => {
    expect(tablesGridClass(1)).toBe("grid-cols-1");
    expect(tablesGridClass(4)).toContain("3xl:grid-cols-2");
  });
});

describe("tableHighlights", () => {
  it("returns null before anyone has played", () => {
    expect(tableHighlights([row({ played: 0 })])).toBeNull();
    expect(tableHighlights([])).toBeNull();
  });

  it("names the best attack and the best defence", () => {
    const h = tableHighlights([
      row({ teamId: "a", teamName: "A", goalsFor: 12, goalsAgainst: 9 }),
      row({ teamId: "b", teamName: "B", goalsFor: 8, goalsAgainst: 3 }),
    ]);
    expect(h?.bestAttack).toMatchObject({ teamName: "A", value: 12 });
    expect(h?.bestDefence).toMatchObject({ teamName: "B", value: 3 });
  });

  it("ranks clubs in form by wins minus losses and drops flat runs", () => {
    const h = tableHighlights([
      row({ teamId: "a", teamName: "A", form: ["W", "W", "W", "D", "L"] }),
      row({ teamId: "b", teamName: "B", form: ["W", "W", "W", "W", "W"] }),
      row({ teamId: "c", teamName: "C", form: ["L", "L", "D", "L", "L"] }),
      row({ teamId: "d", teamName: "D", form: ["W", "L", "D"] }),
    ]);
    expect(h?.inForm.map((c) => c.teamName)).toEqual(["B", "A"]);
  });
});
