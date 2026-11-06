import { describe, expect, it } from "vitest";
import { findFinal, knockoutChampion, type BracketRow } from "./season-champion";

let seq = 0;
function row(over: Partial<BracketRow>): BracketRow {
  seq += 1;
  return {
    id: over.id ?? `m${seq}`,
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

/** A played two-legged tie: the node, its two legs, optionally a decider. */
function tie(
  id: string,
  round: number,
  home: string,
  away: string,
  winner: string,
  decider?: string,
): BracketRow[] {
  const rows = [
    row({ id, roundNumber: round, isTwoLegged: true, homeTeamId: home, awayTeamId: away, winnerTeamId: winner, deciderMatchId: decider ?? null }),
    row({ id: `${id}-l1`, roundNumber: round, tieId: id, leg: 1, homeTeamId: home, awayTeamId: away, winnerTeamId: null }),
    row({ id: `${id}-l2`, roundNumber: round, tieId: id, leg: 2, homeTeamId: away, awayTeamId: home, winnerTeamId: null }),
  ];
  if (decider)
    rows.push(row({ id: decider, roundNumber: round, homeTeamId: away, awayTeamId: home, winnerTeamId: winner }));
  return rows;
}

/** Season 8's VCL knockout, as production has it: no slots, no wiring. */
function season8(sharedFinalRound = false): BracketRow[] {
  const finalRound = sharedFinalRound ? 4 : 5;
  return [
    ...tie("r1a", 1, "E", "F", "E"),
    ...tie("r1b", 1, "G", "H", "G"),
    ...tie("qf1", 2, "NR", "E", "NR"),
    ...tie("qf2", 2, "BL", "G", "BL"),
    ...tie("qf3", 2, "DFT", "I", "DFT"),
    ...tie("qf4", 2, "MY", "J", "MY"),
    // Both semi-finals level on aggregate and settled by a decider.
    ...tie("sf1", 3, "BL", "NR", "NR", "sf1-decider"),
    ...tie("sf2", 3, "DFT", "MY", "DFT", "sf2-decider"),
    row({
      id: "third",
      roundNumber: 4,
      roundLabel: sharedFinalRound ? "Finals" : "Third Place Playoff",
      homeTeamId: "BL",
      awayTeamId: "MY",
      winnerTeamId: "BL",
    }),
    row({
      id: "final",
      roundNumber: finalRound,
      roundLabel: sharedFinalRound ? "Finals" : "Final",
      homeTeamId: "NR",
      awayTeamId: "DFT",
      winnerTeamId: "NR",
    }),
  ];
}

describe("knockoutChampion", () => {
  it("finds Season 8's final alone in the last round, past the 3rd-place game", () => {
    expect(knockoutChampion(season8())).toEqual({
      kind: "decided",
      finalId: "final",
      champion: "NR",
      runnerUp: "DFT",
    });
  });

  it("does not take the 3rd-place game for the final when they share a round", () => {
    // Same round, same label, no slots: only the clubs say which is which.
    expect(knockoutChampion(season8(true))).toMatchObject({
      kind: "decided",
      finalId: "final",
      champion: "NR",
      runnerUp: "DFT",
    });
  });

  it("does not take the 3rd-place game for the final whichever order they come in", () => {
    const rows = season8(true).reverse();
    expect(knockoutChampion(rows)).toMatchObject({ finalId: "final", champion: "NR" });
  });

  it("treats a two-legged final's tie node as the final, not its legs", () => {
    const rows = [
      ...tie("sf1", 1, "A", "C", "A"),
      ...tie("sf2", 1, "B", "D", "B"),
      ...tie("final", 2, "A", "B", "B"),
    ];
    expect(knockoutChampion(rows)).toEqual({
      kind: "decided",
      finalId: "final",
      champion: "B",
      runnerUp: "A",
    });
  });

  it("treats a two-legged final settled by a decider as the tie, not the decider", () => {
    const rows = [...tie("final", 1, "A", "B", "B", "final-decider")];
    expect(knockoutChampion(rows)).toMatchObject({ finalId: "final", champion: "B", runnerUp: "A" });
  });

  it("prefers the match slotted as the final", () => {
    const rows = [
      row({ id: "x", roundNumber: 3, homeTeamId: "A", awayTeamId: "B", winnerTeamId: "A" }),
      row({ id: "y", roundNumber: 3, bracketSlot: "final", homeTeamId: "C", awayTeamId: "D", winnerTeamId: "D" }),
    ];
    expect(knockoutChampion(rows)).toMatchObject({ finalId: "y", champion: "D", runnerUp: "C" });
  });

  it("leaves out a 3rd-place game named by its slot", () => {
    const rows = [
      row({ id: "f", roundNumber: 2, homeTeamId: "A", awayTeamId: "B", winnerTeamId: "B" }),
      row({ id: "t", roundNumber: 2, bracketSlot: "3rd place", homeTeamId: "C", awayTeamId: "D", winnerTeamId: "C" }),
    ];
    expect(knockoutChampion(rows)).toMatchObject({ finalId: "f", champion: "B" });
  });

  it("follows the wiring when the bracket has it", () => {
    const rows = [
      row({ id: "sf", roundNumber: 9, nextMatchId: "f", homeTeamId: "A", awayTeamId: "B", winnerTeamId: "A" }),
      row({ id: "f", roundNumber: 2, homeTeamId: "A", awayTeamId: "C", winnerTeamId: "C" }),
    ];
    expect(knockoutChampion(rows)).toMatchObject({ finalId: "f", champion: "C", runnerUp: "A" });
  });

  it("uses the last knockout stage only", () => {
    const rows = [
      row({ id: "early", stageId: "ko1", stageOrder: 2, roundNumber: 7, homeTeamId: "A", awayTeamId: "B", winnerTeamId: "A" }),
      row({ id: "late", stageId: "ko2", stageOrder: 3, roundNumber: 1, homeTeamId: "C", awayTeamId: "D", winnerTeamId: "D" }),
    ];
    expect(knockoutChampion(rows)).toMatchObject({ finalId: "late", champion: "D" });
  });

  it("says ambiguous when two unrelated matches could be the final", () => {
    const rows = [
      row({ id: "x", roundNumber: 1, homeTeamId: "A", awayTeamId: "B" }),
      row({ id: "y", roundNumber: 1, homeTeamId: "C", awayTeamId: "D", winnerTeamId: "C" }),
    ];
    expect(knockoutChampion(rows).kind).toBe("ambiguous");
  });

  it("names nobody while the final is unplayed", () => {
    const rows = [
      ...tie("sf1", 1, "A", "C", "A"),
      ...tie("sf2", 1, "B", "D", "B"),
      row({ id: "f", roundNumber: 2, homeTeamId: "A", awayTeamId: "B", status: "scheduled", winnerTeamId: null }),
    ];
    expect(knockoutChampion(rows)).toEqual({ kind: "unplayed", finalId: "f" });
  });

  it("says none for an empty bracket", () => {
    expect(knockoutChampion([])).toEqual({ kind: "none" });
    expect(findFinal([])).toBeNull();
  });
});
