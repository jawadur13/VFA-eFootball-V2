/**
 * Shared display words for enum values, dates and seasons, so every page says
 * the same thing (spec X4, X5, G6). Safe in server and client components.
 */
import { LEAGUE_TZ } from "./league-time";

/** Placeholder for a club slot that is not decided yet (knockout ties). */
export const TBD = "TBD";

/*
  Every match / season / competition / gameweek / auction / lot / entity / news
  status in src/lib/database.types.ts, plus "cancelled" and "upcoming".
  `retired` reads as "Inactive" — clubs and players are never "retired" to a fan.
*/
const STATUS: Record<string, string> = {
  // match_status
  scheduled: "Scheduled",
  live: "Live",
  played: "Played",
  postponed: "Postponed",
  bye: "Bye",
  cancelled: "Cancelled",
  // season_status / competition_status / gameweek_status / entity_status
  upcoming: "Upcoming",
  draft: "Draft",
  active: "Active",
  completed: "Completed",
  retired: "Inactive",
  // auction_status
  setup: "Setup",
  paused: "Paused",
  finished: "Finished",
  confirmed: "Confirmed",
  // auction_lot_status
  queued: "Queued",
  sold: "Sold",
  unsold: "Unsold",
  kept: "Kept",
  withdrawn: "Withdrawn",
  // news_status
  published: "Published",
};

function titleCase(value: string): string {
  return value
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/** A status enum value as a word. Unknown values are Title Cased. */
export function statusLabel(value: string): string {
  const key = value.trim().toLowerCase();
  return STATUS[key] ?? titleCase(value);
}

const DATE_STYLES = {
  short: { day: "numeric", month: "short", year: "numeric" },
  long: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
} as const;

/**
 * "4 Sep 2026" (short) or "Friday, 4 September 2026" (long), in league
 * (Dhaka) time. A date-only value ("YYYY-MM-DD") is a calendar date, not an
 * instant, so it is never shifted a day.
 */
export function formatDate(iso: string, style: "short" | "long" = "short"): string {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  let date: Date;
  let timeZone: string;
  if (dateOnly) {
    date = new Date(Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])));
    timeZone = "UTC";
  } else {
    date = new Date(iso);
    timeZone = LEAGUE_TZ;
  }
  if (Number.isNaN(date.getTime())) return iso;
  const text = new Intl.DateTimeFormat("en-GB", { timeZone, ...DATE_STYLES[style] }).format(date);
  // Newer ICU writes "Sept" for en-GB; every other short month is three letters.
  return style === "short" ? text.replace(/\bSept\b/, "Sep") : text;
}

/** "Season 08". */
export function seasonLabel(n: number): string {
  return `Season ${String(n).padStart(2, "0")}`;
}
