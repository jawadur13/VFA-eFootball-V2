import { describe, expect, it } from "vitest";
import { formRuns, type FormMatch } from "./form-guide";

function m(over: Partial<FormMatch> & { home: string; away: string; score: [number, number] }): FormMatch {
  return {
    homeTeamId: over.home,
    awayTeamId: over.away,
    homeScore: over.score[0],
    awayScore: over.score[1],
    competitionCode: "VPL",
    gameweekNumber: null,
    roundNumber: null,
    createdAt: "2026-01-01T00:00:00Z",
    homeName: over.home,
    ...over,
  };
}

/**
 * Form is the order the matches were played in, which is the order the site
 * shows them in (compareMatches): Gameweek, competition, round, then the
 * order written. Not created_at alone — an import or a bulk entry writes a
 * whole season in one instant (audit DOM-10).
 */
describe("formRuns", () => {
  it("orders by Gameweek before the time the row was written", () => {
    const runs = formRuns([
      m({ home: "a", away: "b", score: [0, 1], gameweekNumber: 2, createdAt: "2026-01-01T00:00:00Z" }),
      m({ home: "a", away: "c", score: [3, 0], gameweekNumber: 1, createdAt: "2026-02-01T00:00:00Z" }),
    ]);
    expect(runs.get("a")).toEqual(["W", "L"]);
    expect(runs.get("b")).toEqual(["W"]);
    expect(runs.get("c")).toEqual(["L"]);
  });

  it("rows written in the same instant follow their round", () => {
    const at = "2026-03-01T10:00:00Z";
    const runs = formRuns([
      m({ home: "a", away: "b", score: [1, 1], roundNumber: 3, createdAt: at }),
      m({ home: "b", away: "a", score: [2, 0], roundNumber: 1, createdAt: at }),
      m({ home: "a", away: "c", score: [1, 0], roundNumber: 2, createdAt: at }),
    ]);
    expect(runs.get("a")).toEqual(["L", "W", "D"]);
  });

  it("returns the whole run; the caller decides how many to keep", () => {
    const list = [1, 2, 3, 4, 5, 6, 7].map((n) =>
      m({ home: "a", away: "b", score: [n % 2, 0], gameweekNumber: n }),
    );
    expect(formRuns(list).get("a")).toEqual(["W", "D", "W", "D", "W", "D", "W"]);
  });
});
