import { describe, expect, it } from "vitest";
import { checkPlayerStat } from "./player-stat";

const base = {
  status: "played" as const,
  homeTeamId: "H",
  awayTeamId: "A",
  homeScore: 3,
  awayScore: 1,
  clubTeamId: "H",
  goals: 2,
  clubGoalsFromOthers: 1,
};

describe("checkPlayerStat", () => {
  it("accepts goals that fit inside the club's score", () => {
    expect(checkPlayerStat(base)).toBeNull();
  });

  it("refuses goals beyond the club's score, counting team-mates' goals", () => {
    expect(checkPlayerStat({ ...base, goals: 3 })).toMatch(/3 goals/);
  });

  it("uses the away score for an away club", () => {
    expect(
      checkPlayerStat({ ...base, clubTeamId: "A", goals: 2, clubGoalsFromOthers: 0 }),
    ).toMatch(/1 goal/);
  });

  it("refuses stats on a match that has not been played", () => {
    for (const status of ["scheduled", "live", "postponed", "bye"] as const) {
      expect(checkPlayerStat({ ...base, status })).toMatch(/played/);
    }
  });

  it("lets assists stand without a cap", () => {
    expect(checkPlayerStat({ ...base, goals: 0 })).toBeNull();
  });

  it("does not cap goals when the score is unknown", () => {
    expect(checkPlayerStat({ ...base, homeScore: null, goals: 9 })).toBeNull();
  });
});
