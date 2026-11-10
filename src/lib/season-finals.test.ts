import { describe, expect, it } from "vitest";
import {
  finalFor,
  finalLinkLabel,
  finalScoreLabel,
  finalsByCompetition,
  toFinalCandidate,
  toSeasonFinal,
  type FinalCandidate,
  type RawFinalRow,
  type SeasonFinal,
} from "./season-finals";

function row(over: Partial<FinalCandidate>): FinalCandidate {
  return {
    id: "m",
    competitionId: "c1",
    stageId: "ko",
    stageOrder: 2,
    roundNumber: 1,
    roundLabel: null,
    bracketSlot: null,
    nextMatchId: null,
    isTwoLegged: false,
    tieId: null,
    leg: null,
    deciderMatchId: null,
    status: "played",
    homeTeamId: "A",
    awayTeamId: "B",
    winnerTeamId: "A",
    ...over,
  };
}

describe("finalsByCompetition", () => {
  it("finds each competition's final on its own, ignoring the 3rd-place game", () => {
    const finals = finalsByCompetition([
      row({ id: "semi", roundNumber: 1, homeTeamId: "A", awayTeamId: "B", winnerTeamId: "A" }),
      row({ id: "semi2", roundNumber: 1, homeTeamId: "C", awayTeamId: "D", winnerTeamId: "C" }),
      row({ id: "third", roundNumber: 2, roundLabel: "3rd place", homeTeamId: "B", awayTeamId: "D" }),
      row({ id: "final", roundNumber: 2, roundLabel: "Final", homeTeamId: "A", awayTeamId: "C" }),
      row({ id: "other", competitionId: "c2", bracketSlot: "final" }),
    ]);
    expect(finals.get("c1")?.id).toBe("final");
    expect(finals.get("c2")?.id).toBe("other");
  });

  it("leaves a competition out when its final cannot be told", () => {
    const finals = finalsByCompetition([
      row({ id: "a", homeTeamId: "A", awayTeamId: "B" }),
      row({ id: "b", homeTeamId: "C", awayTeamId: "D" }),
    ]);
    expect(finals.has("c1")).toBe(false);
  });

  it("is empty for no rows", () => {
    expect(finalsByCompetition([]).size).toBe(0);
  });
});

describe("finalScoreLabel", () => {
  const base = { homeScore: 1, awayScore: 3, homePens: null, awayPens: null, homeSlug: "a", awaySlug: "b" };

  it("is written from the champion's side", () => {
    expect(finalScoreLabel(base, "b")).toBe("3–1");
    expect(finalScoreLabel(base, "a")).toBe("1–3");
  });

  it("falls back to home-away when the champion is unknown", () => {
    expect(finalScoreLabel(base, null)).toBe("1–3");
  });

  it("adds the shoot-out the same way round", () => {
    const level = { ...base, homeScore: 2, awayScore: 2, homePens: 3, awayPens: 4 };
    expect(finalScoreLabel(level, "b")).toBe("2–2 (4–3 pens)");
  });

  it("is null with no score", () => {
    expect(finalScoreLabel({ ...base, homeScore: null }, "a")).toBeNull();
  });
});

const sf = (over: Partial<SeasonFinal>): SeasonFinal => ({
  competitionId: "c1", matchId: "m1", status: "played",
  homeName: "A", homeSlug: "a", homeLogo: null, awayName: "B", awaySlug: "b", awayLogo: null,
  homeScore: 1, awayScore: 0, homePens: null, awayPens: null,
  winnerTeamId: "A", homeTeamId: "A", awayTeamId: "B", ...over,
});

describe("finalFor", () => {
  it("keeps a played final won by the champion", () => {
    expect(finalFor(sf({}), "A")).not.toBeNull();
  });
  it("drops a final whose winner is someone else", () => {
    expect(finalFor(sf({}), "B")).toBeNull();
  });
  it("drops an unplayed final", () => {
    expect(finalFor(sf({ status: "scheduled", winnerTeamId: null }), "A")).toBeNull();
  });
  it("drops a missing final or champion", () => {
    expect(finalFor(null, "A")).toBeNull();
    expect(finalFor(sf({}), null)).toBeNull();
  });
});

describe("finalLinkLabel", () => {
  it("calls a league's knockout a playoff final", () => {
    expect(finalLinkLabel(true)).toBe("Playoff final");
    expect(finalLinkLabel(false)).toBe("Final");
  });
});

describe("row mapping", () => {
  const raw: RawFinalRow = {
    id: "m9", competition_id: "c9", status: "played", home_score: 2, away_score: 2,
    home_pens: 4, away_pens: 3, winner_team_id: "H", home_team_id: "H", away_team_id: "W",
    next_match_id: null, bracket_slot: "final", is_two_legged: false, tie_id: null, leg: null,
    decider_match_id: null, stages: { id: "s", order: 3 }, rounds: { number: 5, label: "Final" },
    home: { name: "Home", slug: "home", logo_url: "h.png" }, away: null,
  };

  it("maps a row into the shape findFinal reads", () => {
    expect(toFinalCandidate(raw)).toMatchObject({
      id: "m9", competitionId: "c9", stageId: "s", stageOrder: 3, roundNumber: 5,
      roundLabel: "Final", bracketSlot: "final", winnerTeamId: "H",
    });
  });

  it("maps a row into the display shape, tolerating a missing club", () => {
    expect(toSeasonFinal("c9", raw)).toMatchObject({
      competitionId: "c9", matchId: "m9", homeName: "Home", homeLogo: "h.png",
      awayName: null, homePens: 4, awayPens: 3, winnerTeamId: "H",
    });
  });
});
