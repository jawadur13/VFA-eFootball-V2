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
