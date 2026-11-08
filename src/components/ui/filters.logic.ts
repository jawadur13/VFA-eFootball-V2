/** A set of param edits. `null`, `""` and `"all"` mean "no filter": the key is removed. */
export type ParamChanges = Record<string, string | null>;

/**
 * The params after a set of edits. A copy, never the input.
 *
 * `page` always goes: narrowing a list while on page 3 of the old one lands
 * you past the end of the new one, which reads as "no results".
 */
export function withChanges(current: URLSearchParams, changes: ParamChanges): URLSearchParams {
  const next = new URLSearchParams(current.toString());
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === "" || value === "all") next.delete(key);
    else next.set(key, value);
  }
  next.delete("page");
  return next;
}

/**
 * What "Apply" navigates to: only the keys the sheet's draft touched, written
 * over the params as they are now. The draft was a snapshot taken when the
 * sheet opened; anything that changed the URL since (a debounced search
 * landing, another control) is kept rather than reverted. `null` when nothing
 * was touched, so Apply has nothing to do.
 */
export function applyDraft(
  live: URLSearchParams,
  draft: URLSearchParams,
  touched: Iterable<string>,
): URLSearchParams | null {
  const keys = [...new Set(touched)];
  if (keys.length === 0) return null;
  return withChanges(live, Object.fromEntries(keys.map((key) => [key, draft.get(key)])));
}

/** The params the filter sheet holds: everything the bar owns except the search, which stays inline. */
export function sheetParams(owned: string[], searchParam: string | null): string[] {
  return searchParam === null ? owned : owned.filter((key) => key !== searchParam);
}

/**
 * The n in "Filters (n)": how many of the sheet's params are set. A sort and
 * its direction are one choice, so `dir` only counts when `sort` is not set.
 */
export function activeFilterCount(keys: string[], params: URLSearchParams): number {
  const set = keys.filter((key) => params.get(key));
  const sorted = set.includes("sort");
  return set.filter((key) => !(key === "dir" && sorted)).length;
}
