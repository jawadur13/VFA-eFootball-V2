import type { Outcome } from "@/lib/competitions";

/** Goal difference as the table prints it: a plus for a positive, a true minus sign for a negative. */
export function formatGoalDiff(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return "0";
}

/**
 * The grid a competition's tables sit in: one column, or two side by side from
 * 1920px where there are several (the groups of a group stage).
 */
export function tablesGridClass(tableCount: number): string {
  return tableCount > 1 ? "grid-cols-1 3xl:grid-cols-2" : "grid-cols-1";
}

export type HighlightRow = {
  teamId: string;
  teamName: string;
  played: number;
  goalsFor: number;
  goalsAgainst: number;
  form: Outcome[];
};

export type TableHighlights = {
  bestAttack: { teamId: string; teamName: string; value: number };
  bestDefence: { teamId: string; teamName: string; value: number };
  inForm: { teamId: string; teamName: string; form: Outcome[] }[];
};

const momentum = (form: Outcome[]) =>
  form.reduce((sum, r) => sum + (r === "W" ? 1 : r === "L" ? -1 : 0), 0);

/**
 * What the side panel next to a league table says, from rows the table already
 * has: the club that scores most, the one that concedes least, and up to three
 * clubs on a run (wins minus losses over the last five, above zero).
 */
export function tableHighlights(rows: readonly HighlightRow[]): TableHighlights | null {
  const played = rows.filter((r) => r.played > 0);
  if (played.length === 0) return null;
  const attack = [...played].sort((a, b) => b.goalsFor - a.goalsFor)[0];
  const defence = [...played].sort((a, b) => a.goalsAgainst - b.goalsAgainst)[0];
  const inForm = played
    .map((r) => ({ teamId: r.teamId, teamName: r.teamName, form: r.form, score: momentum(r.form) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ teamId, teamName, form }) => ({ teamId, teamName, form }));
  return {
    bestAttack: { teamId: attack.teamId, teamName: attack.teamName, value: attack.goalsFor },
    bestDefence: { teamId: defence.teamId, teamName: defence.teamName, value: defence.goalsAgainst },
    inForm,
  };
}
