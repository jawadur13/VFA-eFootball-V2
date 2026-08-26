/**
 * What a merge does to two players' match statistics.
 *
 * `player_match_stats` is unique on (match_id, player_id), so moving one
 * player's rows onto another cannot be a blind update: where both appear in
 * the same match — the same person entered twice under two spellings — there
 * would be two rows for one player in one match, and the database would refuse
 * the second.
 *
 * So the rows are planned first. This is the only arithmetic a merge does, and
 * being pure is what makes it testable without a database and without risking
 * a career on a guess.
 */

export type StatRow = {
  id: string;
  matchId: string;
  goals: number;
  assists: number;
};

export type MergePlan = {
  /** Rows that simply change owner — the loser played, the keeper did not. */
  move: string[];
  /** The keeper's row, with the loser's numbers added into it. */
  combine: { id: string; goals: number; assists: number }[];
  /** The loser's row for a match they were both in, once combined. */
  drop: string[];
};

export function planStatMerge(keep: StatRow[], merge: StatRow[]): MergePlan {
  const byMatch = new Map(keep.map((row) => [row.matchId, row]));

  const plan: MergePlan = { move: [], combine: [], drop: [] };

  for (const row of merge) {
    const existing = byMatch.get(row.matchId);

    if (!existing) {
      plan.move.push(row.id);
      continue;
    }

    /*
      Added, not replaced. Two goals recorded under one spelling and one under
      the other is a hat-trick, and any other rule would quietly lose a goal
      that was really scored.
    */
    plan.combine.push({
      id: existing.id,
      goals: existing.goals + row.goals,
      assists: existing.assists + row.assists,
    });
    plan.drop.push(row.id);
  }

  return plan;
}
