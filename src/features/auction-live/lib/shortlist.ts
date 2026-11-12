/**
 * "My shortlist": the players a visitor starred, on this device only, one list per
 * auction (keyed by the auction id). Player ids, not lot ids, so a player removed and
 * re-added to the pool during setup keeps their star. A signed-in manager's list is
 * kept in their account instead (`account-shortlist.ts`), which moves this one there.
 *
 * Pure and injectable like `src/lib/lang.ts`; `client/use-shortlist.ts` binds it to
 * `window`. Every storage access is guarded: blocked storage keeps the list in memory
 * for this page view, and nothing ever throws into the render.
 */
type StorageLike = Pick<Storage, "getItem" | "setItem"> & Partial<Pick<Storage, "removeItem">>;
type StorageEventLike = { key: string | null };
type EventTargetLike = {
  addEventListener(type: "storage", fn: (e: StorageEventLike) => void): void;
  removeEventListener(type: "storage", fn: (e: StorageEventLike) => void): void;
};

export const SHORTLIST_PREFIX = "vfa-auction-shortlist:";
export const shortlistKey = (auctionId: string) => `${SHORTLIST_PREFIX}${auctionId}`;

const EMPTY: readonly string[] = Object.freeze([]);

function parse(raw: string | null | undefined): readonly string[] {
  if (!raw) return EMPTY;
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return EMPTY;
    return [...new Set(v.filter((x): x is string => typeof x === "string"))];
  } catch {
    return EMPTY;
  }
}

export type ShortlistStore = {
  subscribe(listener: () => void): () => void;
  /** Stable: the same array until the saved value changes. */
  get(auctionId: string): readonly string[];
  getServerSnapshot(): readonly string[];
  toggle(auctionId: string, playerId: string): void;
  /** Forgets this device's list for one auction (once it has moved to the manager's account). */
  clear(auctionId: string): void;
};

export function createShortlistStore(env: {
  storage: () => StorageLike | null;
  target?: () => EventTargetLike | null;
}): ShortlistStore {
  const listeners = new Set<() => void>();
  /** Lists kept in memory only because storage refused them. */
  const memory = new Map<string, readonly string[]>();
  /** The last raw value read per key, and the array made from it. */
  const cache = new Map<string, { raw: string | null; list: readonly string[] }>();

  const read = (key: string): string | null => {
    try {
      return env.storage()?.getItem(key) ?? null;
    } catch {
      return null; // storage blocked
    }
  };
  const emit = () => listeners.forEach((l) => l());
  const onStorage = (e: StorageEventLike) => {
    if (e.key === null || e.key.startsWith(SHORTLIST_PREFIX)) emit();
  };

  const get = (auctionId: string): readonly string[] => {
    const key = shortlistKey(auctionId);
    const mem = memory.get(key);
    if (mem) return mem;
    const raw = read(key);
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.list;
    const list = parse(raw);
    cache.set(key, { raw, list });
    return list;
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
    get,
    getServerSnapshot: () => EMPTY,
    toggle(auctionId, playerId) {
      const key = shortlistKey(auctionId);
      const now = get(auctionId);
      const next = now.includes(playerId) ? now.filter((id) => id !== playerId) : [...now, playerId];
      let written = false;
      try {
        const s = env.storage();
        if (s) {
          s.setItem(key, JSON.stringify(next));
          written = true;
        }
      } catch {
        /* storage blocked: keep it in memory */
      }
      if (written) memory.delete(key);
      else memory.set(key, next);
      emit();
    },
    clear(auctionId) {
      const key = shortlistKey(auctionId);
      memory.delete(key);
      try {
        const s = env.storage();
        if (s?.removeItem) s.removeItem(key);
        else s?.setItem(key, "[]");
      } catch {
        /* storage blocked: nothing was saved there */
      }
      emit();
    },
  };
}
