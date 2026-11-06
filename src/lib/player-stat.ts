/**
 * Whether a player's goals and assists may be recorded for a match.
 *
 * Returns a plain-sentence refusal, or null when the stat is fine. Pure so it
 * can be tested without a database; the action supplies the facts.
 */
export type PlayerStatFacts = {
  status: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  /** The club the player played for in this match. */
  clubTeamId: string;
  goals: number;
  /** Goals already recorded for the same club by other players. */
  clubGoalsFromOthers: number;
};

export function checkPlayerStat(facts: PlayerStatFacts): string | null {
  if (facts.status !== "played") {
    return "Goals and assists can only be recorded once the match has been played.";
  }
  const clubScore = facts.clubTeamId === facts.homeTeamId ? facts.homeScore : facts.awayScore;
  if (clubScore === null) return null;
  if (facts.goals + facts.clubGoalsFromOthers > clubScore) {
    const others = facts.clubGoalsFromOthers;
    return (
      `That club scored ${clubScore} ${clubScore === 1 ? "goal" : "goals"} in this match` +
      (others > 0 ? `, ${others} already recorded for other players` : "") +
      `, so ${facts.goals} ${facts.goals === 1 ? "goal" : "goals"} here is too many.`
    );
  }
  return null;
}
