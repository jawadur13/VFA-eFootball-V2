import { isLeg, isTieNode } from "./tie";

/**
 * Which match was the final, and who won it (audit DOM-9, DOM-11).
 *
 * The close dialog proposes a champion for every knockout competition. It used
 * to take "the match in the highest round with nothing after it", which is
 * wrong three ways for the brackets this league actually plays:
 *
 *   * a two-legged final is three rows in one round — the tie and its two legs
 *     — so it looked like three finals and nobody was proposed;
 *   * a decider (Season 8's supermatch) is a fourth row in that round;
 *   * a 3rd-place game in the final's round looked like a second final.
 *
 * Season 8's Champions League is the case that matters: rounds 1–5, ties in
 * rounds 1–3 (the semi-finals settled by deciders), the 3rd-place game alone
 * in round 4, the final alone in round 5, and no bracket_slot or next_match_id
 * anywhere. This must name NR Elite.
 *
 * The rule, in order:
 *
 *   1. Only the last knockout stage counts.
 *   2. A bracket node is a tie or a stand-alone match — never a leg (the tie
 *      speaks for it) and never a decider (the tie it settled does).
 *   3. One node slotted `final` is the final.
 *   4. Otherwise a 3rd-place game (by slot or round label) is not a candidate,
 *      nor is any node wired to a later one; the candidates are those left in
 *      the highest round.
 *   5. If more than one is left, the final is the one whose two clubs both won
 *      in the round before — the 3rd-place game is between the two that lost.
 *   6. Anything still undecided is ambiguous, and the admin picks.
 */

export type BracketRow = {
  id: string;
  stageId: string;
  /** The stage's `order`; the highest-ordered knockout stage is the bracket. */
  stageOrder: number;
  roundNumber: number | null;
  roundLabel: string | null;
  bracketSlot: string | null;
  nextMatchId: string | null;
  isTwoLegged: boolean;
  tieId: string | null;
  leg: number | null;
  deciderMatchId: string | null;
  status: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  winnerTeamId: string | null;
};

export type FinalVerdict =
  | { kind: "decided"; finalId: string; champion: string; runnerUp: string | null }
  | { kind: "unplayed"; finalId: string }
  | { kind: "ambiguous" }
  | { kind: "none" };

export const THIRD_PLACE = /\b(third|3rd|bronze)\b/i;
const FINAL = /^\s*(grand\s+)?final\s*$/i;

function isThirdPlace(m: BracketRow): boolean {
  return THIRD_PLACE.test(m.bracketSlot ?? "") || THIRD_PLACE.test(m.roundLabel ?? "");
}

/** The final's row, null when the bracket is empty, or "ambiguous". */
export function findFinal(rows: readonly BracketRow[]): BracketRow | null | "ambiguous" {
  if (rows.length === 0) return null;

  // 1 · the last knockout stage.
  const lastOrder = Math.max(...rows.map((m) => m.stageOrder));
  const lastStageId = rows.find((m) => m.stageOrder === lastOrder)!.stageId;
  const stage = rows.filter((m) => m.stageId === lastStageId);

  // 2 · bracket nodes.
  const deciders = new Set(stage.map((m) => m.deciderMatchId).filter((id): id is string => id !== null));
  const nodes = stage.filter(
    (m) => (isTieNode(m) || !isLeg(m)) && !deciders.has(m.id) && m.status !== "bye",
  );
  if (nodes.length === 0) return null;

  // 3 · a slot that says so.
  const slotted = nodes.filter((m) => FINAL.test(m.bracketSlot ?? ""));
  if (slotted.length === 1) return slotted[0];

  // 4 · the highest round, without the 3rd-place game or anything that feeds on.
  const pool = nodes.filter((m) => !isThirdPlace(m) && m.nextMatchId === null);
  if (pool.length === 0) return "ambiguous";
  const round = (m: BracketRow) => m.roundNumber ?? Number.NEGATIVE_INFINITY;
  const top = Math.max(...pool.map(round));
  const candidates = pool.filter((m) => round(m) === top);
  if (candidates.length === 1) return candidates[0];

  // A round labelled exactly "Final" holding one candidate besides others.
  const labelled = candidates.filter((m) => FINAL.test(m.roundLabel ?? ""));
  if (labelled.length === 1) return labelled[0];

  // 5 · the one between the previous round's winners.
  const earlier = nodes.map(round).filter((r) => r < top);
  if (earlier.length > 0) {
    const previous = Math.max(...earlier);
    const winners = new Set(
      nodes
        .filter((m) => round(m) === previous && m.winnerTeamId !== null)
        .map((m) => m.winnerTeamId as string),
    );
    const between = candidates.filter(
      (m) =>
        m.homeTeamId !== null &&
        m.awayTeamId !== null &&
        winners.has(m.homeTeamId) &&
        winners.has(m.awayTeamId),
    );
    if (between.length === 1) return between[0];
  }

  // 6 · the admin decides.
  return "ambiguous";
}

export function knockoutChampion(rows: readonly BracketRow[]): FinalVerdict {
  const final = findFinal(rows);
  if (final === null) return { kind: "none" };
  if (final === "ambiguous") return { kind: "ambiguous" };
  if (!final.winnerTeamId) return { kind: "unplayed", finalId: final.id };
  const runnerUp =
    final.winnerTeamId === final.homeTeamId ? final.awayTeamId : final.homeTeamId;
  return { kind: "decided", finalId: final.id, champion: final.winnerTeamId, runnerUp };
}
