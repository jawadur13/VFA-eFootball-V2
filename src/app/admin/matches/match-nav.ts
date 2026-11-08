/**
 * Getting around the results desk (spec A6): back to the filtered list you
 * came from, and on to the next match still waiting for a result.
 */

export const MATCHES_LIST = "/admin/matches";

/** The list's own URL, with whatever filters, sort and page it is showing. */
export function listHref(params: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const text = query.toString();
  return text ? `${MATCHES_LIST}?${text}` : MATCHES_LIST;
}

/**
 * A `?from=` value the match page may link back to, or null.
 *
 * Only the matches list itself is accepted: the value comes from the address
 * bar, and a back link is not a place to send somebody off-site.
 */
export function safeFrom(from: string | string[] | undefined): string | null {
  if (typeof from !== "string") return null;
  if (from !== MATCHES_LIST && !from.startsWith(`${MATCHES_LIST}?`)) return null;
  if (from.includes("\\") || from.includes("//")) return null;
  return from;
}

/** A link inside the desk that keeps the way back to the list. */
export function withFrom(href: string, from: string | null): string {
  if (!from) return href;
  return `${href}${href.includes("?") ? "&" : "?"}from=${encodeURIComponent(from)}`;
}

/**
 * The next match in the same Gameweek still without a result, in list order,
 * after this one and then round from the start. Played matches and byes have
 * nothing to enter.
 */
export function nextWithoutResult<T extends { id: string; status: string }>(
  matches: T[],
  currentId: string,
): T | null {
  const open = (m: T) => m.id !== currentId && m.status !== "played" && m.status !== "bye";
  const at = matches.findIndex((m) => m.id === currentId);
  const after = at === -1 ? matches : matches.slice(at + 1);
  const before = at === -1 ? [] : matches.slice(0, at);
  return after.find(open) ?? before.find(open) ?? null;
}
