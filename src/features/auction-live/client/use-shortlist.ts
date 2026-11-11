"use client";
import { useCallback, useSyncExternalStore } from "react";
import { createShortlistStore } from "../lib/shortlist";

const store = createShortlistStore({
  storage: () => (typeof localStorage === "undefined" ? null : localStorage),
  target: () => (typeof window === "undefined" ? null : window),
});

/**
 * This device's shortlist for one auction (player ids). Empty on the server and
 * while hydrating, then the saved list (`useSyncExternalStore`, like `use-lang.ts`),
 * so the stars never cause a hydration mismatch. Follows other tabs too.
 */
export function useShortlist(auctionId: string): [readonly string[], (playerId: string) => void] {
  const get = useCallback(() => store.get(auctionId), [auctionId]);
  const ids = useSyncExternalStore(store.subscribe, get, store.getServerSnapshot);
  const toggle = useCallback((playerId: string) => store.toggle(auctionId, playerId), [auctionId]);
  return [ids, toggle];
}
