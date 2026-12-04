import { formatLeague } from "./league-time";

/**
 * Priority time: the last minutes before a Gameweek's deadline.
 *
 * A match that has not been played by then is decided by it: both managers have
 * to be active and start the match before the deadline (rulebook, "Priority
 * Time"). The length belongs to the season (`seasons.priority_minutes`), so one
 * number covers every Gameweek, and 0 turns it off. Like the deadline itself,
 * it is shown and never enforced (D6).
 */

/** Also the database's limit (0058). */
export const MAX_PRIORITY_MINUTES = 240;

/**
 * "23:34" to "23:59" in Dhaka time, or null when there is no priority time.
 *
 * `day` is the day it begins. It comes once a Gameweek, and the times alone
 * read as if it came every evening.
 */
export function priorityWindow(
  deadline: string,
  minutes: number,
): { day: string; from: string; to: string } | null {
  const end = new Date(deadline).getTime();
  if (Number.isNaN(end) || !(minutes > 0)) return null;
  const start = new Date(end - minutes * 60_000);
  return {
    day: formatLeague(start, "date"),
    from: formatLeague(start, "time"),
    to: formatLeague(new Date(end), "time"),
  };
}

/** "4 Dec 2026, 23:59 · priority time from 23:34", for lists of Gameweeks. */
export function deadlineText(deadline: string, minutes: number): string {
  const priority = priorityWindow(deadline, minutes);
  return formatLeague(deadline, "datetime") + (priority ? ` · priority time from ${priority.from}` : "");
}

export type DeadlinePhase = "open" | "priority" | "passed";

/** Where a Gameweek stands against its deadline. All times in milliseconds. */
export function deadlinePhase(deadline: number, minutes: number, now: number): DeadlinePhase {
  if (now >= deadline) return "passed";
  return now >= deadline - minutes * 60_000 ? "priority" : "open";
}

/** What an admin typed, as whole minutes; null when it is not a length we accept. */
export function parsePriorityMinutes(value: string): number | null {
  const text = value.trim();
  if (!/^\d{1,4}$/.test(text)) return null;
  const minutes = Number(text);
  return minutes <= MAX_PRIORITY_MINUTES ? minutes : null;
}
