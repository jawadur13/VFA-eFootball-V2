/**
 * Text matching for the lists the public site already holds in memory.
 *
 * The admin lists filter in the database because they are paginated over
 * hundreds of rows. The public ones are different: a season is a few dozen
 * matches and a handful of clubs, and those fetches are cached. Filtering the
 * cached list in the server component keeps one cache entry instead of one per
 * search term, and still never ships rows the visitor cannot see.
 *
 * Pure, so the rules are testable without a database.
 */

/** Case, accents and stray spacing should never decide whether a name matches. */
export function normalise(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Does any of these fields match the search?
 *
 * Every word has to appear *somewhere*, not all in one field — so "madrid
 * real" finds Real Madrid, and searching a club and a competition together
 * narrows rather than finding nothing. An empty search matches everything,
 * which is what makes `filter` with no query a no-op.
 */
export function matchesText(fields: (string | null | undefined)[], query: string): boolean {
  const q = normalise(query);
  if (!q) return true;

  const haystack = fields
    .filter((field): field is string => Boolean(field))
    .map(normalise)
    .join(" ");

  return q.split(" ").every((word) => haystack.includes(word));
}
