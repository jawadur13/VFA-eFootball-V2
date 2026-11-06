/**
 * Does this result make sense for a knockout? (audit DOM-7)
 *
 * A shootout is only taken when the score is level, cannot itself end level,
 * and does not exist in a league or a group. And a played knockout match left
 * level with no shootout has no winner: the bracket would stall without a word.
 *
 * Legs and ties are exempt from the "cannot end level" rule — a leg may be
 * drawn, and a tie is settled by its aggregate, the away-goals rule or a
 * decider. The database applies the same rule on write (0041); this says it
 * first, in a sentence.
 */
import { isLeg, isTieNode } from "./tie";

export type ResultInput = {
  stageType: string | null;
  isTwoLegged: boolean;
  tieId: string | null;
  leg: number | null;
  deciderMatchId: string | null;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  penalties: boolean;
  homePens: number | null;
  awayPens: number | null;
  /**
   * The shootout's winner as already stored (0013). The form never writes it,
   * but a row that has one is a settled shootout without a score, and must
   * stay re-saveable.
   */
  penaltyWinnerTeamId: string | null;
};

const NO_PENALTIES = new Set(["league", "group"]);

export function validateKnockoutResult(r: ResultInput): string | null {
  const scored = r.homeScore !== null && r.awayScore !== null;
  const level = scored && r.homeScore === r.awayScore;

  if (r.penalties) {
    if (r.stageType !== null && NO_PENALTIES.has(r.stageType)) {
      return "Penalties are only for knockout matches.";
    }
    if (scored && !level) {
      return "Penalties are only taken when the score is level.";
    }
    if (r.homePens !== null && r.awayPens !== null) {
      if (r.homePens === r.awayPens) {
        return "A penalty shootout cannot end level.";
      }
    } else if (r.penaltyWinnerTeamId === null && r.status === "played") {
      return "Enter both penalty scores.";
    }
  }

  if (
    r.stageType === "knockout" &&
    !isTieNode(r) &&
    !isLeg(r) &&
    r.deciderMatchId === null &&
    r.status === "played" &&
    level &&
    !r.penalties
  ) {
    return "A knockout match cannot end level. Record the penalty shootout.";
  }

  return null;
}
