import { formatDate } from "@/lib/labels";
import type { Outcome } from "@/lib/competitions";

/** The scoreline in the hero: "0 – 5" once played, "v" before. */
export function scoreText(match: {
  status: string;
  homeScore: number | null;
  awayScore: number | null;
}): string {
  if (match.status !== "played" || match.homeScore === null || match.awayScore === null) return "v";
  return `${match.homeScore} – ${match.awayScore}`;
}

/** The date under the competition line, or null when the Gameweek has none. */
export function whenText(date: string | null): string | null {
  return date ? formatDate(date, "long") : null;
}

/** One head-to-head row's caption: when, which season, which competition. */
export function meetingCaption(parts: {
  date: string | null;
  seasonName: string | null;
  competitionName: string;
}): string {
  return [parts.date ? formatDate(parts.date, "short") : null, parts.seasonName, parts.competitionName]
    .filter(Boolean)
    .join(" · ");
}

/** The screen title: "Home v Away". */
export function matchTitle(home: string | null, away: string | null): string {
  return `${home ?? "TBD"} v ${away ?? "TBD"}`;
}

/** Form is worth a row only for a club that has results; never a dash. */
export function formSides<T extends { results: Outcome[] }>(sides: T[]): T[] {
  return sides.filter((side) => side.results.length > 0);
}
