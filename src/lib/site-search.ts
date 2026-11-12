import { matchesText, normalise } from "./filter";

/**
 * The rules behind the site-wide search (/search): how a name matches and
 * ranks, the suggestions shown while typing, and the recent searches kept on
 * this device. Pure, so they are tested without a browser or a database; the
 * server read is `server/public/search.ts`, the box is
 * `app/(public)/search/search-box.tsx`.
 *
 * Matching is the site's (`lib/filter.ts`): accents, case and spacing never
 * decide it, so "aguero" finds "Agüero" — but it is not fuzzy, so "haland"
 * does not find "Haaland".
 */

/** Shorter than this and every club in the league matches. */
export const MIN_QUERY = 2;

/** Collapse the spacing a person typed: "  real   madrid " → "real madrid". */
export function cleanQuery(query: string): string {
  return query.trim().replace(/\s+/g, " ");
}

/**
 * How well `name` (or, failing that, one of `others`) matches the query:
 * 0 the whole name, 1 the start of the name, 2 the start of a word in it,
 * 3 anywhere (every word of the query somewhere). `null` for no match.
 */
export function matchRank(
  name: string,
  others: (string | null | undefined)[],
  query: string,
): number | null {
  const q = normalise(query);
  if (!matchesText([name, ...others], q)) return null;
  const n = normalise(name);
  if (n === q) return 0;
  if (n.startsWith(q)) return 1;
  if (n.includes(` ${q}`)) return 2;
  return 3;
}

/**
 * The rows that match, best first; ties in name order. `fields` gives the name
 * first, then anything else that may match (a nickname, a short name).
 */
export function rankMatches<T>(
  rows: readonly T[],
  fields: (row: T) => [string, ...(string | null | undefined)[]],
  query: string,
): T[] {
  if (cleanQuery(query).length < MIN_QUERY) return [];
  const ranked: { row: T; rank: number; name: string }[] = [];
  for (const row of rows) {
    const [name, ...others] = fields(row);
    const rank = matchRank(name, others, query);
    if (rank !== null) ranked.push({ row, rank, name });
  }
  ranked.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
  return ranked.map((r) => r.row);
}

export type SuggestKind = "club" | "player" | "manager";

/**
 * One name the search box can suggest. Short keys: the whole index travels to
 * the browser once, with the /search page.
 */
export type SuggestEntry = {
  k: SuggestKind;
  /** The name shown. */
  n: string;
  /** Where choosing it goes. */
  h: string;
  /** The line under it: a player's club, a manager's club. */
  d: string | null;
  /** Other names it is known by (a nickname, a short name). */
  a?: string[];
};

const KIND_ORDER: Record<SuggestKind, number> = { club: 0, player: 1, manager: 2 };

/** The best `limit` names for what has been typed so far. */
export function suggest(index: readonly SuggestEntry[], query: string, limit = 8): SuggestEntry[] {
  if (cleanQuery(query).length < MIN_QUERY) return [];
  const ranked: { entry: SuggestEntry; rank: number }[] = [];
  for (const entry of index) {
    const rank = matchRank(entry.n, entry.a ?? [], query);
    if (rank !== null) ranked.push({ entry, rank });
  }
  ranked.sort(
    (a, b) =>
      a.rank - b.rank ||
      KIND_ORDER[a.entry.k] - KIND_ORDER[b.entry.k] ||
      a.entry.n.localeCompare(b.entry.n),
  );
  return ranked.slice(0, limit).map((r) => r.entry);
}

/** How many suggestions the box shows. */
export const SUGGEST_LIMIT = 8;

/**
 * What the up and down arrows do in the search box. The suggestions trail the
 * typing by a beat; an arrow pressed inside that beat first catches them up
 * (`term` becomes `value`), so it never lands on a suggestion for text no
 * longer in the box. A move onto a fresh list starts at the first (down) or
 * last (up) option; otherwise it steps and wraps. `null` when there is
 * nothing to move to.
 */
export function arrowMove(input: {
  index: readonly SuggestEntry[];
  value: string;
  term: string;
  /** Whether the list is showing now. */
  open: boolean;
  /** The highlighted option for `term`, or -1. */
  active: number;
  down: boolean;
}): { term: string; active: number } | null {
  const { index, value, term, open, active, down } = input;
  const n = suggest(index, value, SUGGEST_LIMIT).length;
  if (n === 0) return null;
  const fresh = term !== value || !open || active < 0;
  const next = fresh ? (down ? 0 : n - 1) : down ? (active + 1) % n : (active - 1 + n) % n;
  return { term: value, active: next };
}

// ---------------------------------------------------------------------------
// Recent searches: the last few, on this device only.

export const RECENT_KEY = "vfa-recent-searches";
export const RECENT_MAX = 8;

const EMPTY: readonly string[] = Object.freeze([]);
const same = (a: string, b: string) => normalise(a) === normalise(b);

/** Newest first, no repeats (accents and case ignored), at most `RECENT_MAX`. */
export function addRecent(list: readonly string[], query: string): string[] {
  const q = cleanQuery(query);
  if (q.length < MIN_QUERY) return [...list];
  return [q, ...list.filter((item) => !same(item, q))].slice(0, RECENT_MAX);
}

export function removeRecent(list: readonly string[], query: string): string[] {
  return list.filter((item) => !same(item, query));
}

/** What storage held, made safe: strings only, cleaned, no repeats, capped. */
export function parseRecent(raw: string | null | undefined): readonly string[] {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return EMPTY;
    let list: string[] = [];
    for (const item of value) {
      if (typeof item !== "string") continue;
      const q = cleanQuery(item);
      if (q.length >= MIN_QUERY && !list.some((x) => same(x, q))) list = [...list, q];
    }
    return list.slice(0, RECENT_MAX);
  } catch {
    return EMPTY;
  }
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type StorageEventLike = { key: string | null };
type EventTargetLike = {
  addEventListener(type: "storage", fn: (e: StorageEventLike) => void): void;
  removeEventListener(type: "storage", fn: (e: StorageEventLike) => void): void;
};

export type RecentStore = {
  subscribe(listener: () => void): () => void;
  /** Stable: the same array until the list changes. */
  getSnapshot(): readonly string[];
  getServerSnapshot(): readonly string[];
  add(query: string): void;
  remove(query: string): void;
  clear(): void;
};

/**
 * The recent-searches list behind `useSyncExternalStore`, like `lang.ts`:
 * empty on the server, the saved list after hydrating, and other tabs
 * followed. Blocked storage keeps the list in memory for this page view;
 * nothing ever throws into a render.
 */
export function createRecentStore(env: {
  storage: () => StorageLike | null;
  target?: () => EventTargetLike | null;
}): RecentStore {
  const listeners = new Set<() => void>();
  /** Set only while storage refuses to be written. */
  let memory: readonly string[] | null = null;
  let cache: { raw: string | null; list: readonly string[] } = { raw: null, list: EMPTY };

  const emit = () => listeners.forEach((l) => l());
  const onStorage = (e: StorageEventLike) => {
    if (e.key === null || e.key === RECENT_KEY) emit();
  };

  const snapshot = (): readonly string[] => {
    if (memory !== null) return memory;
    let raw: string | null;
    try {
      raw = env.storage()?.getItem(RECENT_KEY) ?? null;
    } catch {
      return EMPTY; // storage blocked
    }
    if (raw !== cache.raw) cache = { raw, list: parseRecent(raw) };
    return cache.list;
  };

  const write = (list: readonly string[]) => {
    let written = false;
    try {
      const storage = env.storage();
      if (storage) {
        if (list.length > 0) storage.setItem(RECENT_KEY, JSON.stringify(list));
        else storage.removeItem(RECENT_KEY);
        written = true;
      }
    } catch {
      /* storage blocked: keep it in memory */
    }
    memory = written ? null : list;
    emit();
  };

  return {
    subscribe(listener) {
      if (listeners.size === 0) env.target?.()?.addEventListener("storage", onStorage);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) env.target?.()?.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot: snapshot,
    getServerSnapshot: () => EMPTY,
    add: (query) => write(addRecent(snapshot(), query)),
    remove: (query) => write(removeRecent(snapshot(), query)),
    clear: () => write(EMPTY),
  };
}
