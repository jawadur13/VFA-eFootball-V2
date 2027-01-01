import { leagueToday, parseLeagueLocal } from "@/lib/league-time";

const DAY = 60 * 60 * 24;

/**
 * The copyright year in Dhaka, and how long it may be cached: a day, or less
 * on 31 December, so a page built that day asks again once it is the new year.
 * A plain day-long cache kept last year's date on the site well into 1 January.
 */
export function copyrightYear(now: Date = new Date()): { year: number; revalidate: number } {
  const year = Number(leagueToday(now).slice(0, 4));
  const newYear = parseLeagueLocal(`${year + 1}-01-01T00:00`).getTime();
  const left = Math.ceil((newYear - now.getTime()) / 1000);
  // Never under a minute: the last seconds of the year should not rebuild on every visit.
  return { year, revalidate: Math.max(60, Math.min(DAY, left)) };
}
