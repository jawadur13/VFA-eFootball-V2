/**
 * Does this click start a client navigation the progress bar should follow?
 *
 * Pure, over a plain description of the click, so the rules (modifier keys,
 * new tabs, downloads, hash-only moves, other origins) can be tested without a
 * DOM. The component builds the description from the real event.
 *
 * `defaultPrevented` is deliberately not consulted: Next's <Link> cancels the
 * browser's own navigation and does it on the client, so a prevented click is
 * exactly the one to follow. A click some other handler cancelled would start a
 * bar nobody ends, which the component's timeout does.
 */
export type ClickInfo = {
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
  if (click.button !== 0) return false;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false;
  if (!click.href || click.download) return false;
  if (click.target && click.target !== "_self") return false;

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
  // Same page, perhaps a different #fragment: nothing is fetched.
  if (to.pathname === from.pathname && to.search === from.search) return false;
  return true;
}
