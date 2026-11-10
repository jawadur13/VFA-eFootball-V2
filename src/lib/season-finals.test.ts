import { describe, expect, it } from "vitest";
import { finalScoreLabel, finalsByCompetition, type FinalCandidate } from "./season-finals";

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
