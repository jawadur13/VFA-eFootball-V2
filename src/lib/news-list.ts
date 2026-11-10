/**
 * The /news list: filtering by year and text, and paging at 12.
 *
 * Pure, so the rules are testable without a database. The news query returns
 * no type or season, so the only grouping it supports honestly is the year an
 * article was published, in league (Dhaka) time.
 */
import { matchesText } from "@/lib/filter";
import { leagueDate } from "@/lib/league-time";

export const NEWS_PER_PAGE = 12;

/** "2026", or null when the article has no usable date. */
export function newsYear(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return leagueDate(date).slice(0, 4);
}

export type YearOption = { value: string; count: number };

/** Every year with an article, newest first. */
export function yearOptions(rows: { publishedAt: string | null }[]): YearOption[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const year = newsYear(row.publishedAt);
    if (year) counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.value.localeCompare(a.value));
}

/** A `?year=` value, only if some article has it. */
export function parseYear(value: string | undefined, options: YearOption[]): string | null {
  return value && options.some((option) => option.value === value) ? value : null;
}

export function filterNews<T extends { title: string; excerpt: string | null; publishedAt: string | null }>(
  rows: T[],
  { q, year }: { q: string; year: string | null },
): T[] {
  return rows.filter(
    (row) =>
      (!year || newsYear(row.publishedAt) === year) &&
      // The standfirst as well as the headline: a headline is easy to forget.
      matchesText([row.title, row.excerpt], q),
  );
}

export function paginate<T>(rows: T[], requested: number, perPage = NEWS_PER_PAGE) {
  const pageCount = Math.max(1, Math.ceil(rows.length / perPage));
  const page = Math.min(Math.max(1, requested), pageCount);
  const from = (page - 1) * perPage;
  return {
    items: rows.slice(from, from + perPage),
    page,
    pageCount,
    hasMore: page < pageCount,
    total: rows.length,
  };
}
