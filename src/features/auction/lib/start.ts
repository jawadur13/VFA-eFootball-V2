/**
 * The auction's start time in words, and how long until it, in English and
 * Bangla. Pure (the clock is passed in) and hand-formatted rather than Intl,
 * so the server and the browser always print the same text.
 */
import { AUCTION_STARTS_AT } from "../promo";

export type StartLang = "en" | "bn";

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const bn = (s: string) => s.replace(/\d/g, (d) => BN_DIGITS[+d]);

const WEEKDAY = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  bn: ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"],
};
const MONTH = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  bn: ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"],
};

export const startMs = (iso: string = AUCTION_STARTS_AT): number => Date.parse(iso);

/** The parts of a moment on a Dhaka wall clock. */
function dhaka(ms: number) {
  const d = new Date(ms + DHAKA_OFFSET_MS);
  return { wd: d.getUTCDay(), day: d.getUTCDate(), mon: d.getUTCMonth(), h: d.getUTCHours(), m: d.getUTCMinutes() };
}

/** The Bangla time of day for an hour (রাত for 8 PM–3 AM, and so on). */
function bnDayPart(h: number): string {
  if (h >= 20 || h < 4) return "রাত";
  if (h < 6) return "ভোর";
  if (h < 12) return "সকাল";
  if (h < 16) return "দুপুর";
  if (h < 18) return "বিকেল";
  return "সন্ধ্যা";
}

/**
 * "Sunday 22 November, 9:00 PM" / "রবিবার ২২ নভেম্বর, রাত ৯টা".
 * `short`: "Sun 22 Nov, 9 PM" (English only; for the strip).
 */
export function startText(lang: StartLang, opts: { short?: boolean; iso?: string } = {}): string {
  const t = dhaka(startMs(opts.iso));
  const h12 = t.h % 12 === 0 ? 12 : t.h % 12;
  const mm = String(t.m).padStart(2, "0");
  if (lang === "bn") {
    const time = t.m === 0 ? `${h12}টা` : `${h12}:${mm}`;
    return bn(`${WEEKDAY.bn[t.wd]} ${t.day} ${MONTH.bn[t.mon]}, ${bnDayPart(t.h)} ${time}`);
  }
  const ampm = t.h < 12 ? "AM" : "PM";
  if (opts.short) {
    return `${WEEKDAY.en[t.wd].slice(0, 3)} ${t.day} ${MONTH.en[t.mon].slice(0, 3)}, ${t.m === 0 ? h12 : `${h12}:${mm}`} ${ampm}`;
  }
  return `${WEEKDAY.en[t.wd]} ${t.day} ${MONTH.en[t.mon]}, ${h12}:${mm} ${ampm}`;
}

/**
 * How long until the start: "in 1 day 4 h", "in 3 h 20 min", "in 12 min",
 * "any minute now", or null once the start time has passed.
 */
export function startsIn(nowMs: number, lang: StartLang, iso?: string): string | null {
  const left = startMs(iso) - nowMs;
  if (left <= 0) return null;
  const mins = Math.floor(left / 60000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (lang === "bn") {
    if (mins < 1) return "এখনই শুরু হবে";
    const parts = d > 0 ? [`${d} দিন`, h > 0 ? `${h} ঘণ্টা` : ""] : h > 0 ? [`${h} ঘণ্টা`, m > 0 ? `${m} মিনিট` : ""] : [`${m} মিনিট`];
    return bn(`শুরু হতে ${parts.filter(Boolean).join(" ")} বাকি`);
  }
  if (mins < 1) return "any minute now";
  const parts = d > 0 ? [`${d} ${d === 1 ? "day" : "days"}`, h > 0 ? `${h} h` : ""] : h > 0 ? [`${h} h`, m > 0 ? `${m} min` : ""] : [`${m} min`];
  return `in ${parts.filter(Boolean).join(" ")}`;
}

/** Whether the start time has come (the live status, when known, says more). */
export const hasStarted = (nowMs: number, iso?: string): boolean => nowMs >= startMs(iso);

/** A YouTube video id from any YouTube link (watch, youtu.be, shorts, embed), or null. */
export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/);
  return m ? m[1] : null;
}
