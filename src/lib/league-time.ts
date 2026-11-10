/**
 * The league runs on Dhaka time (UTC+6, no DST) for admin input, display and
 * "today". Safe in server and client components.
 */
export const LEAGUE_TZ = "Asia/Dhaka";
const OFFSET = "+06:00"; // Bangladesh has no DST

/** Reads a datetime-local value ("YYYY-MM-DDTHH:mm") as Dhaka time. */
export function parseLeagueLocal(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) throw new Error("Expected YYYY-MM-DDTHH:mm");
  const date = new Date(`${value.slice(0, 16)}:${value.slice(17, 19) || "00"}${OFFSET}`);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid date");
  return date;
}

const parts = (d: Date) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: LEAGUE_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );

/** An instant as a datetime-local value in Dhaka time. */
export function toLeagueLocalInput(iso: string): string {
  const p = parts(new Date(iso));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** The Dhaka calendar day (YYYY-MM-DD) of an instant. */
export function leagueDate(value: string | Date): string {
  const p = parts(new Date(value));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Today's date (YYYY-MM-DD) in Dhaka. */
export function leagueToday(now: Date = new Date()): string {
  return leagueDate(now);
}

const STYLES = {
  datetime: { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  date: { day: "numeric", month: "short", year: "numeric" },
  time: { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
} as const;

/**
 * Newer ICU writes "Sept" for en-GB short months while every other month is
 * three letters; the league writes "Sep" everywhere.
 */
export function shortMonth(text: string): string {
  return text.replace(/\bSept\b/g, "Sep");
}

/** Formats an instant in Dhaka time. */
export function formatLeague(value: string | Date, style: keyof typeof STYLES): string {
  return shortMonth(
    new Intl.DateTimeFormat("en-GB", { timeZone: LEAGUE_TZ, ...STYLES[style] }).format(new Date(value)),
  );
}

/**
 * Formats a date-only value ("YYYY-MM-DD") as a calendar date. It is not an
 * instant, so no timezone conversion is applied (it can never shift a day).
 */
export function formatCalendarDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return value;
  return shortMonth(
    new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...STYLES.date }).format(
      new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))),
    ),
  );
}
