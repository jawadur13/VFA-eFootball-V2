/**
 * Does this click start a client navigation the progress bar should follow?
 *
 * Pure, over a plain description of the click, so the rules (modifier keys,
 * new tabs, downloads, hash-only moves, other origins) can be tested without a
 * DOM. The component builds the description from the real event.
 *
 * The listener runs in the bubble phase, after Next's <Link> handler. Link
 * cancels the browser's navigation and does it on the client, so a click that
 * is NOT default-prevented by then is a full page load (the page unloads, no
 * bar needed) and one that is prevented is the client navigation to follow.
 */
export type ClickInfo = {
  defaultPrevented: boolean;
  /** The anchor's rel attribute, if any. */
  rel?: string | null;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  /** The anchor's resolved absolute href, or null if the click was not on a link. */
  href: string | null;
  target: string | null;
  download: boolean;
  /** The page's current location. */
  current: string;
};

export function startsNavigation(click: ClickInfo): boolean {
  if (!click.defaultPrevented) return false;
  if (click.button !== 0) return false;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false;
  if (!click.href || click.download) return false;
  if (click.target && click.target !== "_self") return false;
  if (click.rel && /(^|\s)external(\s|$)/i.test(click.rel)) return false;

  let to: URL;
  let from: URL;
  try {
    to = new URL(click.href);
    from = new URL(click.current);
  } catch {
    return false;
  }
  if (to.protocol !== "http:" && to.protocol !== "https:") return false;
  if (to.origin !== from.origin) return false;
  // Route handlers and files are fetched, not rendered by the router.
  if (to.pathname === "/api" || to.pathname.startsWith("/api/")) return false;
  if (/\.[a-z0-9]{2,5}$/i.test(to.pathname)) return false;
  // Same page, perhaps a different #fragment or a trailing slash: nothing is fetched.
  if (trim(to.pathname) === trim(from.pathname) && to.search === from.search) return false;
  return true;
}

function trim(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}
