import { describe, expect, it } from "vitest";
import { validateKnockoutResult, type ResultInput } from "./knockout-result";

function r(over: Partial<ResultInput> = {}): ResultInput {
  return {
    stageType: "knockout",
    isTwoLegged: false,
    tieId: null,
    leg: null,
    deciderMatchId: null,
    status: "played",
    homeScore: 1,
    awayScore: 1,
    penalties: true,
    homePens: 4,
    awayPens: 3,
    penaltyWinnerTeamId: null,
    ...over,
  };
}

describe("validateKnockoutResult", () => {
  it("accepts a level knockout match settled on penalties", () => {
    expect(validateKnockoutResult(r())).toBeNull();
  });

  it("accepts a knockout match won in normal time", () => {
    expect(validateKnockoutResult(r({ homeScore: 2, awayScore: 1, penalties: false, homePens: null, awayPens: null }))).toBeNull();
  });

  it("refuses penalties when the score is not level", () => {
    expect(validateKnockoutResult(r({ homeScore: 2, awayScore: 1 }))).toMatch(/level/);
  });

  it("refuses a shootout that ends level", () => {
    expect(validateKnockoutResult(r({ homePens: 3, awayPens: 3 }))).toMatch(/cannot end level/);
  });

  it("refuses a shootout with a missing score", () => {
    expect(validateKnockoutResult(r({ homePens: 3, awayPens: null }))).toMatch(/both penalty/);
  });

  it("refuses penalties in a league or group stage", () => {
    expect(validateKnockoutResult(r({ stageType: "league" }))).toMatch(/knockout/);
    expect(validateKnockoutResult(r({ stageType: "group" }))).toMatch(/knockout/);
  });

  it("refuses a played knockout match left level with no shootout", () => {
    expect(
      validateKnockoutResult(r({ penalties: false, homePens: null, awayPens: null })),
    ).toMatch(/cannot end level/);
  });

  it("does not judge a level match that is not played yet", () => {
    expect(
      validateKnockoutResult(r({ status: "live", penalties: false, homePens: null, awayPens: null })),
    ).toBeNull();
  });

  it("lets a leg end level", () => {
    expect(
      validateKnockoutResult(r({ tieId: "t", leg: 1, penalties: false, homePens: null, awayPens: null })),
    ).toBeNull();
  });

  it("lets a tie end level (its decider or the aggregate rules settle it)", () => {
    expect(
      validateKnockoutResult(r({ isTwoLegged: true, penalties: false, homePens: null, awayPens: null })),
    ).toBeNull();
  });

  it("lets a level league match stand", () => {
    expect(
      validateKnockoutResult(r({ stageType: "league", penalties: false, homePens: null, awayPens: null })),
    ).toBeNull();
  });

  it("lets a level match with a decider stand", () => {
    expect(
      validateKnockoutResult(r({ deciderMatchId: "d", penalties: false, homePens: null, awayPens: null })),
    ).toBeNull();
  });

  it("lets a winner-only shootout (0013) be re-saved", () => {
    expect(
      validateKnockoutResult(r({ homePens: null, awayPens: null, penaltyWinnerTeamId: "a" })),
    ).toBeNull();
  });

  it("still refuses level pens scores when a winner is stored", () => {
    expect(
      validateKnockoutResult(r({ homePens: 3, awayPens: 3, penaltyWinnerTeamId: "a" })),
    ).toMatch(/cannot end level/);
  });

  it("still refuses pens on a non-level match when a winner is stored", () => {
    expect(
      validateKnockoutResult(
        r({ homeScore: 2, awayScore: 1, homePens: null, awayPens: null, penaltyWinnerTeamId: "a" }),
      ),
    ).toMatch(/level/);
  });

  it("refuses half-entered pens without a stored winner", () => {
    expect(validateKnockoutResult(r({ homePens: null, awayPens: 4 }))).toMatch(/both penalty/);
    expect(validateKnockoutResult(r({ homePens: null, awayPens: null }))).toMatch(/both penalty/);
  });

  it("only asks for both pens scores once the match is played", () => {
    expect(validateKnockoutResult(r({ status: "live", homePens: 2, awayPens: null }))).toBeNull();
  });
});
