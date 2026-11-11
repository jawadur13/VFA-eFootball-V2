/**
 * Remembered filters: the chips and selects a visitor last used on a list
 * (/players, /news, the stats leaderboards), kept on this device, and put back
 * when they come back to the bare page.
 *
 * Rules, all here so they are tested once:
 * - Only the page's own filter keys are kept — never the search text (`q`).
 * - Restored only when the URL has no params of its own: a shared link
 *   (`?position=GK`) or a page number always wins. `?shell=` is the app/web
 *   switch, not a filter, so it does not count and is kept on a restore.
 * - Restored once, when the page is opened. Clearing the filters afterwards
 *   saves "nothing", so they stay cleared. Opening a link that has params
 *   neither restores nor overwrites: only the visitor's own changes are saved.
 *
 * Pure and injectable like `lang.ts`; `components/ui/remember-filters.tsx`
 * binds it to `window`. Every storage access is guarded: blocked storage keeps
 * the value in memory for this page view, and nothing throws into a render.
 */

export const FILTER_PREFIX = "vfa-filters:";
/** Set on <html> while a restore is on its way, so the stale list is not shown. */
export const RESTORING_ATTR = "data-filters-restoring";
/** The app/web switch (src/lib/shell.ts); never a filter. */
const SHELL_PARAM = "shell";
/** Search text is never remembered, whatever a page asks for. */
const NEVER = new Set(["q", SHELL_PARAM, "page"]);

type Search = string | URLSearchParams;
const toParams = (s: Search) => (typeof s === "string" ? new URLSearchParams(s) : s);

/** The remembered part of a query: only `keys`, in their order, non-empty. */
export function pickFilters(search: Search, keys: readonly string[]): string {
  const from = toParams(search);
  const out = new URLSearchParams();
  for (const key of keys) {
    if (NEVER.has(key)) continue;
    const value = from.get(key);
    if (value) out.set(key, value);
  }
  return out.toString();
}

/** Whether the URL carries anything of its own (the shell switch aside). */
export function hasOwnParams(search: Search): boolean {
  for (const key of toParams(search).keys()) if (key !== SHELL_PARAM) return true;
  return false;
}

export type FilterAction =
  | { type: "restore"; query: string }
  | { type: "save"; query: string }
  /** Opened from a link with params: show it, but do not overwrite what was saved. */
  | { type: "keep" };

/**
 * What to do when the page's query changes (and once when it mounts, with
 * `first`). A restore keeps `?shell=` if the URL had it.
 */
export function filterStep({
  search,
  saved,
  keys,
  first,
}: {
  search: string;
  saved: string;
  keys: readonly string[];
  first: boolean;
}): FilterAction {
  const params = new URLSearchParams(search);
  if (first && hasOwnParams(params)) return { type: "keep" };
  if (first) {
    const restore = pickFilters(saved, keys);
    if (restore) {
      const shell = params.get(SHELL_PARAM);
      return { type: "restore", query: shell ? `${SHELL_PARAM}=${encodeURIComponent(shell)}&${restore}` : restore };
    }
  }
  return { type: "save", query: pickFilters(params, keys) };
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type FilterMemory = {
  subscribe(listener: () => void): () => void;
  read(id: string): string;
  /** An empty query removes the entry. */
  save(id: string, query: string): void;
  /** Forget the saved filters and the restore note. */
  clear(id: string): void;
  /** The query this page view restored, while the note is due; else null. */
  restored(id: string): string | null;
  markRestored(id: string, query: string): void;
};

export function createFilterMemory(env: { storage: () => StorageLike | null }): FilterMemory {
  const listeners = new Set<() => void>();
  /** Values storage refused, kept for this page view. */
  const memory = new Map<string, string>();
  const restored = new Map<string, string>();
  const emit = () => listeners.forEach((l) => l());
  const key = (id: string) => `${FILTER_PREFIX}${id}`;

  const write = (id: string, query: string) => {
    try {
      const s = env.storage();
      if (s) {
        if (query) s.setItem(key(id), query);
        else s.removeItem(key(id));
        memory.delete(id);
        return;
      }
    } catch {
      /* blocked: memory below */
    }
    memory.set(id, query);
  };

  const read = (id: string): string => {
    if (memory.has(id)) return memory.get(id) ?? "";
    try {
      return env.storage()?.getItem(key(id)) ?? "";
    } catch {
      return "";
    }
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    save(id, query) {
      if (read(id) === query) return;
      write(id, query);
      emit();
    },
    clear(id) {
      write(id, "");
      restored.delete(id);
      emit();
    },
    restored: (id) => restored.get(id) ?? null,
    markRestored(id, query) {
      restored.set(id, query);
      emit();
    },
  };
}

/**
 * Inline, before the list paints on a full page load: if a restore is coming
 * (no params of its own, something saved), mark <html> so the list waits for
 * it instead of flashing the unfiltered one first. CSS lets go after 3 s
 * whatever happens, so a failed script can never leave the list hidden.
 */
export function restoringScript(id: string): string {
  // JSON.stringify, then `<` escaped: nothing in the id can close the tag.
  const k = JSON.stringify(`${FILTER_PREFIX}${id}`).replace(/</g, "\\u003c");
  const attr = JSON.stringify(RESTORING_ATTR);
  return (
    "(function(){try{" +
    "var p=new URLSearchParams(location.search);p.delete('shell');" +
    "if(p.toString())return;" +
    "if(localStorage.getItem(" + k + "))document.documentElement.setAttribute(" + attr + ",'')" +
    "}catch(e){}})()"
  );
}
