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
