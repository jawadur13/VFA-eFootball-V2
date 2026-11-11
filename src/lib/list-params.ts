/**
 * Reading `?q=&sort=&dir=` off a URL, safely.
 *
 * The sort column ends up in a SQL `order by`, so it can never be whatever
 * the URL happened to say. Every list declares which columns it can be
 * ordered by, and anything else falls back to the default — a link someone
 * hand-edited gets the normal list, not an error and not a query someone else
 * wrote.
 *
 * Pure, so the rules are testable without a database or a browser.
 */

export type ListParams = {
  /** The search text, trimmed and collapsed. Empty means no search. */
  q: string;
  /** A column from the caller's whitelist. */
  sort: string;
  dir: "asc" | "desc";
  /** What Supabase's `.order()` wants. */
  ascending: boolean;
};

export type ListParamsInput = {
  q?: string | string[];
  sort?: string | string[];
  dir?: string | string[];
};

/** A repeated param (`?sort=a&sort=b`) arrives as an array; take the first. */
function one(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export function parseListParams(
  input: ListParamsInput,
  options: {
    /** Columns this list may be ordered by. The first is the default. */
    sortable: readonly string[];
    /** Direction when none is given. Names sort A–Z, dates newest first. */
    defaultDir?: "asc" | "desc";
  },
): ListParams {
  const { sortable, defaultDir = "asc" } = options;

  const requested = one(input.sort);
  const sort = sortable.includes(requested) ? requested : (sortable[0] ?? "");

  const requestedDir = one(input.dir);
  const dir = requestedDir === "asc" || requestedDir === "desc" ? requestedDir : defaultDir;

  return {
    // Collapse runs of whitespace so "  real   madrid " matches "real madrid".
    q: one(input.q).trim().replace(/\s+/g, " "),
    sort,
    dir,
    ascending: dir === "asc",
  };
}

/**
 * A search term as a PostgREST `ilike` pattern.
 *
 * `%` and `_` are wildcards there, and a comma ends a value inside the `or()`
 * filter syntax — all three have to be neutralised or a search for "50%" both
 * matches everything and, with a comma, changes the shape of the filter.
 */
export function likePattern(q: string): string {
  const escaped = q.replace(/[\\%_,()]/g, (character) => `\\${character}`);
  return `%${escaped}%`;
}

/**
 * The filters a paged list carries to its next page.
 *
 * Only the named keys (so never `page` itself), the first value of a repeated
 * param, and nothing empty or equal to its default — a link that says
 * `?sort=name&dir=asc` means exactly what the bare URL means. Paging that
 * dropped a filter would quietly widen the list from page 2 on.
 */
export function carryParams(
  input: Record<string, string | string[] | undefined>,
  keys: readonly string[],
  defaults: Record<string, string> = {},
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of keys) {
    const value = one(input[key]);
    if (!value || defaults[key] === value) continue;
    out[key] = value;
  }
  return out;
}

/**
 * The same list, back on page 1: every param kept except `page`. For the
 * "Nothing on this page" message a hand-edited `?page=9` lands on.
 */
export function firstPageHref(
  path: string,
  input: Record<string, string | string[] | undefined>,
): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    const v = one(value);
    if (key === "page" || !v) continue;
    query.set(key, v);
  }
  const s = query.toString();
  return s ? `${path}?${s}` : path;
}
