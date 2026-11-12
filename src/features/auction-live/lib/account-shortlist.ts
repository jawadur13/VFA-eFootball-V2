/**
 * "My shortlist" for a signed-in manager: saved to their account
 * (`auction_shortlists`, migration 0054), so it is the same on every device.
 * Visitors keep the device list in `shortlist.ts`; this store sits beside it.
 *
 * - **Optimistic.** A ★ flips at once and is saved in the background. If the save
 *   fails the star goes back to what the account last confirmed and `failed`
 *   names the player for a few seconds ("Not saved — try again").
 * - **One device list, moved once.** The first time this login loads an auction
 *   that can still take stars (setup, live, paused), any stars kept on this device
 *   are added to the account (adding ignores ones already there), then the device
 *   list is cleared. Run again it finds nothing to move, so it is idempotent across
 *   reloads and devices. A refused move keeps the device list and still loads the
 *   account's list. Once the auction is over the move is never tried, and the
 *   device list stays on show.
 * - **Other devices.** The list is read again when the tab comes back (focus or
 *   `visibilitychange`); no Realtime.
 * - **Degrades to the device.** Until the account list has loaded, or if it
 *   cannot be loaded (offline, or the table is not there yet), `get` returns
 *   null and the caller keeps using the device list. A missing table stops the
 *   store asking again for the rest of the page view.
 *
 * Pure and injectable; `client/use-shortlist.ts` binds it to Supabase.
 */

/** The account side, as `client/use-shortlist.ts` implements it with the browser client. */
export type ShortlistApi = {
  /** The signed-in user's id (the profile id), or null. */
  userId(): Promise<string | null>;
  /** The player ids this user starred in one auction. */
  list(auctionId: string, userId: string): Promise<string[]>;
  /** Stars these players; ones already starred are left as they are. */
  add(auctionId: string, userId: string, playerIds: readonly string[]): Promise<void>;
  /** Unstars one player; nothing to remove is fine. */
  remove(auctionId: string, userId: string, playerId: string): Promise<void>;
};

/** Thrown by the api when the table (or the database) is not there: stop asking. */
export class ShortlistUnavailable extends Error {}

/** PostgREST's "no such table" codes: the schema cache miss, and Postgres' own. */
export function isMissingTable(code: string | null | undefined): boolean {
  return code === "PGRST205" || code === "42P01";
}

export type SaveStatus = {
  /** True once this auction's list is the account's; false while it is the device's. */
  account: boolean;
  /** The player whose last ★ change was not saved, for a few seconds; else null. */
  failed: string | null;
};

export type AccountShortlistStore = {
  subscribe(listener: () => void): () => void;
  /**
   * Keeps one auction's list loaded for `owner` (who is signed in: their club id)
   * while watched. A different owner drops every list at once. `open`: the auction
   * is in setup, live or paused, so device stars may still be moved into the
   * account. Returns the unwatch.
   */
  watch(auctionId: string, owner: string, open: boolean): () => void;
  /** The account list (stable until it changes), or null: not loaded, or unavailable. */
  get(auctionId: string): readonly string[] | null;
  status(auctionId: string): SaveStatus;
  /** Only while `get` returns a list. */
  toggle(auctionId: string, playerId: string): void;
};

type Pending = { on: boolean; seq: number };
type Entry = {
  list: readonly string[] | null;
  /** What the account last said (a load, or a save that went through). */
  confirmed: Set<string>;
  /** Saves still in flight, by player: the latest wish wins over a reload. */
  pending: Map<string, Pending>;
  /** One save chain per player, so an add and a remove can never cross. */
  chains: Map<string, Promise<void>>;
  failed: string | null;
  failTimer: ReturnType<typeof setTimeout> | null;
  status: SaveStatus;
  loading: boolean;
  lastLoad: number;
  watchers: number;
  /** The auction can still take stars (setup, live, paused): the device list may be moved. */
  open: boolean;
};

const NOT_YET: SaveStatus = Object.freeze({ account: false, failed: null });
export const FAILED_NOTE_MS = 8000;
/** A focus and a visibilitychange arrive together; one read covers both. */
const RELOAD_GAP_MS = 2000;

export function createAccountShortlistStore(env: {
  api: () => Promise<ShortlistApi>;
  device: { get(auctionId: string): readonly string[]; clear(auctionId: string): void };
  /** Calls `fn` when the visitor returns to the tab; returns the unlisten. None in tests. */
  onReturn?: (fn: () => void) => () => void;
  now?: () => number;
}): AccountShortlistStore {
  const now = env.now ?? (() => Date.now());
  const listeners = new Set<() => void>();
  const entries = new Map<string, Entry>();
  /** Logins (`user:auction`) whose device list has been moved, or tried, this page view. */
  const merged = new Set<string>();
  let owner: string | null = null;
  let user: string | null = null;
  let unavailable = false;
  let watching = 0;
  let unlisten: (() => void) | null = null;
  /** Bumped on an owner change, so a load or save from before it is ignored. */
  let epoch = 0;

  const emit = () => listeners.forEach((l) => l());
  const entry = (auctionId: string): Entry => {
    let e = entries.get(auctionId);
    if (!e) {
      e = { list: null, confirmed: new Set(), pending: new Map(), chains: new Map(), failed: null, failTimer: null,
        status: NOT_YET, loading: false, lastLoad: 0, watchers: 0, open: false };
      entries.set(auctionId, e);
    }
    return e;
  };
  const setStatus = (e: Entry) => {
    const account = e.list !== null;
    if (e.status.account !== account || e.status.failed !== e.failed) e.status = { account, failed: e.failed };
  };
  /** The list to show: what the account said, with saves still in flight on top. Same array if unchanged. */
  const show = (e: Entry, base: Iterable<string>) => {
    const ids = new Set(base);
    for (const [p, w] of e.pending) {
      if (w.on) ids.add(p);
      else ids.delete(p);
    }
    const prev = e.list;
    // Keep the order the stars were added in where we can: existing ones first, new ones after.
    const next = prev ? [...prev.filter((p) => ids.has(p)), ...[...ids].filter((p) => !prev.includes(p))] : [...ids];
    e.list = prev && prev.length === next.length && prev.every((p, i) => p === next[i]) ? prev : next;
    setStatus(e);
  };

  const load = async (auctionId: string) => {
    if (unavailable) return;
    const e = entry(auctionId);
    if (e.loading || (e.list !== null && now() - e.lastLoad < RELOAD_GAP_MS)) return;
    e.loading = true;
    const at = epoch;
    try {
      const api = await env.api();
      const uid = await api.userId();
      if (at !== epoch) return;
      if (!uid) return; // signed out under us: stay on the device list
      user = uid;
      const key = `${uid}:${auctionId}`;
      const local = merged.has(key) ? [] : env.device.get(auctionId);
      // Once the auction is over the account refuses new stars, so the move is never
      // tried: the device list stays on show (read from this device, labelled so) and
      // no request is made, on this load or any return to the tab.
      if (local.length > 0 && !e.open) return;
      let moved = false;
      if (local.length > 0) {
        try {
          await api.add(auctionId, uid, local);
          moved = true;
        } catch (err) {
          // A refused move (offline, or a starred player no longer in the pool) never
          // blocks the account list: the device list is kept, untouched, and the move
          // is tried again on the next page load, not on every return to the tab.
          if (err instanceof ShortlistUnavailable) throw err;
        }
      }
      merged.add(key);
      const ids = await api.list(auctionId, uid);
      if (at !== epoch) return;
      e.confirmed = new Set(ids);
      show(e, ids);
      // Cleared only after a move that went through, and only now the account list is
      // on screen, so no star blinks off in between.
      if (moved) env.device.clear(auctionId);
    } catch (err) {
      // Nothing changes on screen: the account list stays as it was (or the device one is used).
      if (err instanceof ShortlistUnavailable) unavailable = true;
    } finally {
      if (at === epoch) {
        e.loading = false;
        e.lastLoad = now();
      }
      emit();
    }
  };

  const onReturn = () => {
    for (const [id, e] of entries) if (e.watchers > 0) void load(id);
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    watch(auctionId, who, open) {
      if (who !== owner) {
        // A different login: nothing from the last one may show for a moment.
        owner = who;
        user = null;
        epoch += 1;
        for (const e of entries.values()) if (e.failTimer) clearTimeout(e.failTimer);
        const kept = new Map([...entries].map(([id, e]) => [id, e.watchers] as const));
        entries.clear();
        for (const [id, w] of kept) entry(id).watchers = w;
        emit();
      }
      const e = entry(auctionId);
      e.open = open;
      e.watchers += 1;
      watching += 1;
      if (watching === 1) unlisten = env.onReturn?.(onReturn) ?? null;
      void load(auctionId);
      let done = false;
      return () => {
        if (done) return;
        done = true;
        e.watchers -= 1;
        watching -= 1;
        if (watching === 0) {
          unlisten?.();
          unlisten = null;
        }
      };
    },
    get: (auctionId) => entries.get(auctionId)?.list ?? null,
    status: (auctionId) => entries.get(auctionId)?.status ?? NOT_YET,
    toggle(auctionId, playerId) {
      const e = entries.get(auctionId);
      const uid = user;
      if (!e || e.list === null || !uid) return;
      const on = !e.list.includes(playerId);
      const seq = (e.pending.get(playerId)?.seq ?? 0) + 1;
      e.pending.set(playerId, { on, seq });
      if (e.failTimer) clearTimeout(e.failTimer);
      e.failTimer = null;
      e.failed = null;
      show(e, e.list);
      emit();

      const at = epoch;
      const prev = e.chains.get(playerId) ?? Promise.resolve();
      const run = prev
        .then(async () => {
          const api = await env.api();
          if (on) await api.add(auctionId, uid, [playerId]);
          else await api.remove(auctionId, uid, playerId);
        })
        .then(
          () => {
            if (at !== epoch) return;
            if (on) e.confirmed.add(playerId);
            else e.confirmed.delete(playerId);
            if (e.pending.get(playerId)?.seq === seq) e.pending.delete(playerId);
          },
          () => {
            if (at !== epoch || e.pending.get(playerId)?.seq !== seq) return; // a newer tap decides
            e.pending.delete(playerId);
            // Back to what the account last confirmed for this player.
            const base = new Set(e.list ?? []);
            if (e.confirmed.has(playerId)) base.add(playerId);
            else base.delete(playerId);
            show(e, base);
            e.failed = playerId;
            setStatus(e);
            e.failTimer = setTimeout(() => {
              e.failTimer = null;
              e.failed = null;
              setStatus(e);
              emit();
            }, FAILED_NOTE_MS);
            emit();
          },
        );
      e.chains.set(playerId, run);
      void run.then(() => {
        if (e.chains.get(playerId) === run) e.chains.delete(playerId);
      });
    },
  };
}
