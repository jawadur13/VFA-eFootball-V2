import { outcome, type Outcome } from "@/lib/competitions";
import { compareMatches, type Orderable } from "@/lib/match-order";

/** A played match, with what it takes to put it in order. */
export type FormMatch = Orderable & {
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number;
  awayScore: number;
};

/**
 * Every club's results, oldest first, in the order the site shows matches in
 * (`compareMatches`: Gameweek, competition, round, then the order written).
 *
 * Ordering by `created_at` alone was wrong whenever a season was imported or
 * entered in bulk: rows written in the same instant came back in any order,
 * and so did the form guide (audit DOM-10).
 */
export function formRuns(matches: readonly FormMatch[]): Map<string, Outcome[]> {
  const runs = new Map<string, Outcome[]>();
  const push = (team: string | null, scored: number, conceded: number) => {
    if (!team) return;
    const run = runs.get(team) ?? [];
    run.push(outcome(scored, conceded));
    runs.set(team, run);
  };
  for (const m of [...matches].sort(compareMatches)) {
    push(m.homeTeamId, m.homeScore, m.awayScore);
    push(m.awayTeamId, m.awayScore, m.homeScore);
  }
  return runs;
}
