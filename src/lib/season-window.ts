import { leagueDate } from "./league-time";
/**
 * When a season actually ran, as opposed to when somebody clicked the button.
 *
 * `seasons.started_on` and `ended_on` used to be stamped with the day an admin
 * activated or closed the season. That is not the same thing, and Season 8
 * showed how far apart the two can drift: its first Gameweek began on 2 June
 * 2026, it was activated on 22 August, and the archive therefore claimed the
 * season had started eleven weeks after its first match was played.
 *
 * The Gameweeks know the answer, so ask them:
 *
 *   **started** — the first Gameweek's start date.
 *   **ended**   — the deadline of the last Gameweek the season actually got to.
 *
 * The "actually got to" matters in both directions. Close a season three weeks
 * late and the last deadline is still the day the football ended. Close one
 * early, with Gameweeks left unplayed, and their deadlines are in the future —
 * dating the archive by them would say the season ended after it was closed.
 * Only Gameweeks whose deadline has passed can have been played, so those are
 * the only ones that can end a season.
 */

/** Just enough of a Gameweek to place it in time. */
export type Dated = {
  /** The day the Gameweek opens (a date, no time). */
  start_date: string;
  /** The moment it closes (a timestamp). */
  deadline: string;
};

const asDate = (timestamp: string) => leagueDate(timestamp);

/**
 * The day the season's football began, or null if it has no Gameweeks yet.
 */
export function seasonStarted(gameweeks: readonly Dated[]): string | null {
  if (gameweeks.length === 0) return null;
  return gameweeks.reduce((first, gw) => (gw.start_date < first ? gw.start_date : first),
    gameweeks[0].start_date);
}

/**
 * The day the season's football ended, or null if none of it has happened yet.
 *
 * `now` is a parameter so the rule can be tested rather than trusted.
 */
export function seasonEnded(gameweeks: readonly Dated[], now: Date = new Date()): string | null {
  const reached = gameweeks.filter((gw) => new Date(gw.deadline) <= now);
  if (reached.length === 0) return null;
  return reached.reduce((last, gw) => {
    const day = asDate(gw.deadline);
    return day > last ? day : last;
  }, asDate(reached[0].deadline));
}
