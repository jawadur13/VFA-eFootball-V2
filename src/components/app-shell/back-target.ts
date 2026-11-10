/**
 * Where the app bar's Back climbs to when there is no VFA page behind this
 * one. A page may name its own (a match from a closed season goes up to that
 * season's results); otherwise it is the path's parent. A name set on another
 * path is never used.
 */
export function backTarget(
  named: { backHref?: string; path: string } | null,
  pathname: string,
  parent: string | null,
): string | null {
  if (named && named.path === pathname && named.backHref) return named.backHref;
  return parent;
}
