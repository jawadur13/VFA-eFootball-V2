import { describe, expect, it } from "vitest";
import { formSides, meetingCaption, matchTitle, scoreText, whenText } from "./hero";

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
  it("is the long league date", () => {
    expect(whenText("2026-09-04")).toBe("Friday, 4 September 2026");
  });
  it("is null with no date", () => {
    expect(whenText(null)).toBeNull();
  });
});

describe("meetingCaption", () => {
  it("joins the parts that exist, date first", () => {
    expect(
      meetingCaption({ date: "2026-09-04", seasonName: "Season 07", competitionName: "VFA Cup" }),
    ).toBe("4 Sep 2026 · Season 07 · VFA Cup");
  });
  it("skips a missing date or season", () => {
    expect(meetingCaption({ date: null, seasonName: null, competitionName: "League" })).toBe("League");
  });
});

describe("matchTitle", () => {
  it("is Home v Away, with TBD for an unset side", () => {
    expect(matchTitle("Real", "Barca")).toBe("Real v Barca");
    expect(matchTitle(null, "Barca")).toBe("TBD v Barca");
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
