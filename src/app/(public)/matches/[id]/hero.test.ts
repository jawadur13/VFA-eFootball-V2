import { describe, expect, it } from "vitest";
import { formSides, matchHeading, matchTitle, scoreLabel, scoreText, whenText } from "./hero";

describe("scoreText", () => {
  it("shows the score of a played match with an en dash", () => {
    expect(scoreText({ status: "played", homeScore: 0, awayScore: 5 })).toBe("0 – 5");
  });
  it("shows v for anything not played", () => {
    expect(scoreText({ status: "scheduled", homeScore: null, awayScore: null })).toBe("v");
  });
  it("does not print null for a played match with no score", () => {
    expect(scoreText({ status: "played", homeScore: null, awayScore: null })).toBe("v");
  });
});

describe("whenText", () => {
  it("is the Gameweek and the week, not a match day", () => {
    expect(whenText("Gameweek 20", "2026-09-04")).toBe("Gameweek 20 · week of 4 Sep 2026");
  });
  it("copes with either part missing", () => {
    expect(whenText("Gameweek 20", null)).toBe("Gameweek 20");
    expect(whenText(null, "2026-09-04")).toBe("week of 4 Sep 2026");
    expect(whenText(null, null)).toBeNull();
  });
});

describe("matchTitle", () => {
  it("is Home v Away, with TBD for an unset side", () => {
    expect(matchTitle({ homeName: "Real", awayName: "Barca" })).toBe("Real v Barca");
    expect(matchTitle({ homeName: null, awayName: "Barca" })).toBe("TBD v Barca");
    expect(
      matchTitle({
        homeName: "Real",
        awayName: null,
        awayFrom: { outcome: "winner", slot: "QF1", clubs: null },
      }),
    ).toBe("Real v Winner of QF1");
  });
});

describe("formSides", () => {
  it("drops sides with no results", () => {
    const sides = [
      { name: "A", teamId: "a", results: ["W" as const] },
      { name: "B", teamId: "b", results: [] },
    ];
    expect(formSides(sides).map((s) => s.teamId)).toEqual(["a"]);
  });
});

describe("formSides single side", () => {
  it("keeps the one club that has results", () => {
    const sides = [
      { name: "A", teamId: "a", results: [] },
      { name: "B", teamId: "b", results: ["L" as const, "W" as const] },
    ];
    expect(formSides(sides).map((s) => s.teamId)).toEqual(["b"]);
  });
  it("is empty when neither has results", () => {
    expect(formSides([{ results: [] }, { results: [] }])).toEqual([]);
  });
});

describe("score for screen readers", () => {
  const played = { status: "played", homeScore: 0, awayScore: 5, homeName: "Home", awayName: "Away" };
  it("labels a played score and heads the page with it", () => {
    expect(scoreLabel(played)).toBe("Home 0, Away 5");
    expect(matchHeading(played)).toBe("Home 0–5 Away");
  });
  it("has no label before kickoff and a plain heading", () => {
    const pending = { ...played, status: "scheduled", homeScore: null, awayScore: null };
    expect(scoreLabel(pending)).toBeNull();
    expect(matchHeading(pending)).toBe("Home v Away");
  });
});
