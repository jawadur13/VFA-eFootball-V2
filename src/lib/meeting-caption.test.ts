import { describe, expect, it } from "vitest";
import { meetingCaption } from "./meeting-caption";

describe("meetingCaption", () => {
  it("says the week, never a bare date", () => {
    expect(
      meetingCaption({ gameweekNumber: 20, date: "2026-09-04", seasonName: "Season 07", competitionName: "VFA Cup" }),
    ).toBe("GW 20 · w/c 4 Sep 2026 · Season 07 · VFA Cup");
  });
  it("keeps the season when the date is missing", () => {
    expect(
      meetingCaption({ gameweekNumber: 3, date: null, seasonName: "Season 07", competitionName: "League" }),
    ).toBe("GW 3 · Season 07 · League");
  });
  it("skips everything missing", () => {
    expect(
      meetingCaption({ gameweekNumber: null, date: null, seasonName: null, competitionName: "League" }),
    ).toBe("League");
  });
});
