/**
 * The app's own record of the pages visited in this tab, so the back button
 * knows whether "back" stays inside VFA.
 *
 * `history.length` alone can't tell: a screen opened from a search result has
 * history behind it, but that history is another site. The stack lives in
 * sessionStorage (per tab, survives a reload) and is updated on every
 * pathname change.
 */

export const HISTORY_STACK_KEY = "vfa-app-history";

const CAP = 50;

/**
 * The stack after arriving at `pathname`. `traversal` is true when the change
 * came from the browser's back/forward (a popstate): if it lands on the page
 * before this one, that is a back step and the top is popped.
 */
export function nextStack(stack: readonly string[], pathname: string, traversal: boolean): string[] {
  if (stack.at(-1) === pathname) return [...stack];
  if (traversal && stack.at(-2) === pathname) return stack.slice(0, -1);
  return [...stack, pathname].slice(-CAP);
}

/** True when `router.back()` will land on a VFA page. */
export function canGoBack(stack: readonly string[], historyLength: number): boolean {
  return historyLength > 1 && stack.length > 1;
}

/** The stack with its top entry swapped for `pathname` (a `router.replace`). */
export function replaceTop(stack: readonly string[], pathname: string): string[] {
  return [...stack.slice(0, -1), pathname];
}

/**
 * The stack to start a document with. A fresh navigation that arrived from
 * another site (or from nowhere: typed, a shortcut, a notification) starts a
 * new stack, so Back can never step out of the app. A reload or a
 * back/forward into the document keeps the stored one.
 */
export function initialStack(
  stored: readonly string[],
  load: { navigationType: string | undefined; referrerSameOrigin: boolean },
): string[] {
  if (load.navigationType === "navigate" && !load.referrerSameOrigin) return [];
  return [...stored];
}

export type BackStep =
  | { type: "back" }
  | { type: "replace"; href: string; stack: string[] }
  | null;

/**
 * What the Back button does on `pathname`: step back through history when
 * the previous entry is a VFA page, otherwise *replace* this screen with its
 * parent. Replacing (not pushing) means a second Back can't bounce back to the
 * deep-linked page; it keeps climbing until a tab's root, where it is null.
 */
export function backStep(
  stack: readonly string[],
  pathname: string,
  historyLength: number,
  parent: string | null,
): BackStep {
  if (canGoBack(stack, historyLength)) return { type: "back" };
  if (parent === null) return null;
  return { type: "replace", href: parent, stack: replaceTop(stack.length ? stack : [pathname], parent) };
}

/** Reads the stack; an unreadable or blocked store is an empty one. */
export function readStack(storage: Pick<Storage, "getItem"> | null): string[] {
  try {
    const raw = storage?.getItem(HISTORY_STACK_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}
