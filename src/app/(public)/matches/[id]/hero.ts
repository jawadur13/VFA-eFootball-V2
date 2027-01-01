import { formatDate } from "@/lib/labels";
import type { Outcome } from "@/lib/competitions";
import { sideLabel, type SidedSources } from "@/lib/slot-source";

/** The scoreline in the hero: "0 – 5" once played, "v" before. */
export function scoreText(match: {
  status: string;
  homeScore: number | null;
  awayScore: number | null;
}): string {
  if (match.status !== "played" || match.homeScore === null || match.awayScore === null) return "v";
  return `${match.homeScore} – ${match.awayScore}`;
}

/**
 * The line under the competition: "Gameweek 20 · week of 4 Sep 2026". The date
 * is the Gameweek's first day, not match day (there is no kickoff time), so it
 * is never a weekday plus a full date.
 */
export function whenText(gameweekLabel: string | null, date: string | null): string | null {
  const week = date ? `week of ${formatDate(date, "short")}` : null;
  return [gameweekLabel, week].filter(Boolean).join(" · ") || null;
}

/** Spoken form of the score: "Home 0, Away 5". Null before the match is played. */
export function scoreLabel(match: {
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  homeName: string | null;
  awayName: string | null;
}): string | null {
  if (scoreText(match) === "v") return null;
  return `${match.homeName ?? "TBD"} ${match.homeScore}, ${match.awayName ?? "TBD"} ${match.awayScore}`;
}

/** The page's h1: the title, with the result once played ("Home 0–5 Away"). */
export function matchHeading(
  match: {
    status: string;
    homeScore: number | null;
    awayScore: number | null;
    homeName: string | null;
    awayName: string | null;
  } & SidedSources,
): string {
  if (scoreText(match) === "v") return matchTitle(match);
  return `${match.homeName ?? "TBD"} ${match.homeScore}–${match.awayScore} ${match.awayName ?? "TBD"}`;
}

/** The screen title: "Home v Away", an undecided side by where its club comes from. */
export function matchTitle(
  match: { homeName: string | null; awayName: string | null } & SidedSources,
): string {
  return `${sideLabel(match.homeName, match.homeFrom)} v ${sideLabel(match.awayName, match.awayFrom)}`;
}

/** Form is worth a row only for a club that has results; never a dash. */
export function formSides<T extends { results: Outcome[] }>(sides: T[]): T[] {
  return sides.filter((side) => side.results.length > 0);
}
