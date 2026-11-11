/**
 * `/` and Ctrl+K (⌘K) open search from anywhere on the site, on a desktop.
 *
 * The rules are pure so they are tested without a browser; the listener in
 * `components/public/search-shortcut.tsx` only gathers the facts. A shortcut
 * that fires while someone is typing a `/` into a box, or behind an open
 * dialog, is worse than none, so those are refused here, Ctrl+K included.
 */

export type ShortcutKey = {
  key: string;
  /** The physical key (`KeyK`), whatever the layout makes of it. */
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  isComposing?: boolean;
  defaultPrevented?: boolean;
  repeat?: boolean;
};

/** What the key was pressed on: the focused element, as far as the rules care. */
export type ShortcutTarget = {
  tagName?: string;
  isContentEditable?: boolean;
  role?: string | null;
  /** Inside an open listbox, menu or grid (a select's options, a dropdown). */
  inWidget?: boolean;
} | null;

export type ShortcutContext = {
  /** `(pointer: fine)`: a mouse or trackpad, so most likely a keyboard too. */
  finePointer: boolean;
  /** A modal (sheet, chat panel, dialog) is open: its keys are its own. */
  dialogOpen: boolean;
};

const TEXT_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const TEXT_ROLES = new Set(["textbox", "searchbox", "combobox", "spinbutton"]);

/**
 * `/` (Shift allowed, and AltGr, which arrives as Ctrl+Alt, since some layouts
 * need it to type a slash), or Ctrl+K / ⌘K with nothing else held. K is also
 * known by its physical key (`code`), so it works on a non-Latin layout, where
 * `key` is another letter.
 */
export function isSearchShortcut(e: ShortcutKey): boolean {
  if (e.key === "/") {
    const altGr = e.ctrlKey && e.altKey && !e.metaKey;
    return altGr || (!e.ctrlKey && !e.metaKey && !e.altKey);
  }
  if (e.key === "k" || e.key === "K" || e.code === "KeyK") {
    return (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
  }
  return false;
}

/** Would this key land in something the visitor is typing into? */
export function isTypingTarget(target: ShortcutTarget): boolean {
  if (!target) return false;
  if (target.tagName && TEXT_TAGS.has(target.tagName.toUpperCase())) return true;
  if (target.isContentEditable) return true;
  if (target.role && TEXT_ROLES.has(target.role)) return true;
  return Boolean(target.inWidget);
}

export function shouldOpenSearch(
  e: ShortcutKey,
  target: ShortcutTarget,
  context: ShortcutContext,
): boolean {
  if (!context.finePointer || context.dialogOpen) return false;
  if (e.defaultPrevented || e.repeat || e.isComposing) return false;
  if (!isSearchShortcut(e)) return false;
  return !isTypingTarget(target);
}
