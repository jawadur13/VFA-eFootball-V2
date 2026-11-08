/**
 * Which admin section a path is in (A21 wayfinding): the sidebar highlights
 * it, and the phone header and the app bar name it.
 *
 * Pure, and over the same groups the sidebar draws (the admin layout's NAV,
 * filtered to what this admin may open), so the name in the header is always
 * one of the links in the drawer.
 */

export type SectionLink = { href: string; label: string };

/** "Admin" on a page the nav does not list. */
export const ADMIN_FALLBACK_TITLE = "Admin";

/**
 * A link is current on its own page and every page beneath it. "/admin" is
 * the exception: it would otherwise light up for the whole panel.
 */
export function isSectionActive(pathname: string, href: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return path === href || (href !== "/admin" && path.startsWith(`${href}/`));
}

/** The nav entry a path belongs to: the longest active href. */
export function adminSection<T extends SectionLink>(
  pathname: string,
  groups: { items: T[] }[],
): T | null {
  let best: T | null = null;
  for (const group of groups) {
    for (const item of group.items) {
      if (isSectionActive(pathname, item.href) && (!best || item.href.length > best.href.length)) {
        best = item;
      }
    }
  }
  return best;
}

/** The section's name, for the header and the app bar. */
export function adminSectionTitle(pathname: string, groups: { items: SectionLink[] }[]): string {
  return adminSection(pathname, groups)?.label ?? ADMIN_FALLBACK_TITLE;
}
