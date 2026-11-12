"use client";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useMyClub } from "@/lib/use-my-club";
import { createShortlistStore } from "../lib/shortlist";
import type { AuctionStatus } from "../lib/snapshot";
import {
  createAccountShortlistStore, isMissingTable, ShortlistUnavailable, type SaveStatus, type ShortlistApi,
} from "../lib/account-shortlist";

const device = createShortlistStore({
  storage: () => (typeof localStorage === "undefined" ? null : localStorage),
  target: () => (typeof window === "undefined" ? null : window),
});

/**
 * The account side through the browser client, under the table's RLS (a manager
 * reads and writes only their own rows). Imported only for a signed-in manager,
 * so a visitor never downloads the client library for this.
 */
async function loadApi(): Promise<ShortlistApi> {
  const { browserClient } = await import("@/lib/supabase-browser");
  const sb = browserClient();
  const check = (error: { code?: string; message: string } | null) => {
    if (!error) return;
    if (isMissingTable(error.code)) throw new ShortlistUnavailable(error.message);
    throw new Error(error.message);
  };
  return {
    async userId() {
      const { data } = await sb.auth.getSession();
      return data.session?.user.id ?? null;
    },
    async list(auctionId, userId) {
      const { data, error } = await sb.from("auction_shortlists").select("player_id")
        .eq("auction_id", auctionId).eq("profile_id", userId).order("created_at");
      check(error);
      return (data ?? []).map((r) => r.player_id);
    },
    // profile_id is left to the column default (auth.uid()); RLS still checks it.
    async add(auctionId, _userId, playerIds) {
      const { error } = await sb.from("auction_shortlists").upsert(
        playerIds.map((p) => ({ auction_id: auctionId, player_id: p })),
        { onConflict: "auction_id,profile_id,player_id", ignoreDuplicates: true },
      );
      check(error);
    },
    async remove(auctionId, userId, playerId) {
      const { error } = await sb.from("auction_shortlists").delete()
        .eq("auction_id", auctionId).eq("profile_id", userId).eq("player_id", playerId);
      check(error);
    },
  };
}

const account = createAccountShortlistStore({
  api: loadApi,
  device,
  onReturn: (fn) => {
    const onVisible = () => { if (document.visibilityState === "visible") fn(); };
    window.addEventListener("focus", fn);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", fn);
      document.removeEventListener("visibilitychange", onVisible);
    };
  },
});

const subscribe = (listener: () => void) => {
  const a = device.subscribe(listener);
  const b = account.subscribe(listener);
  return () => { a(); b(); };
};
const DEVICE: SaveStatus = Object.freeze({ account: false, failed: null });
const serverStatus = () => DEVICE;

/**
 * Whose list this is: a signed-in manager (the U4 "my club" store) uses their
 * account's list once it has loaded; a visitor, or a manager whose account list
 * is not there (yet), uses this device's.
 */
function useOwner(auctionId: string, status: AuctionStatus): string | null {
  const club = useMyClub();
  const owner = club?.id ?? null;
  // Device stars move into the account only while the auction can still take stars.
  const open = status === "setup" || status === "live" || status === "paused";
  useEffect(() => (owner ? account.watch(auctionId, owner, open) : undefined), [auctionId, owner, open]);
  return owner;
}

/**
 * My shortlist for one auction (player ids). Empty on the server and while
 * hydrating, then the saved list (`useSyncExternalStore`, like `use-lang.ts`),
 * so the stars never cause a hydration mismatch. A visitor's list is this
 * device's and follows other tabs; a manager's is their account's, the same on
 * every device, and is read again when they come back to the tab.
 */
export function useShortlist(auctionId: string, status: AuctionStatus): [readonly string[], (playerId: string) => void] {
  const owner = useOwner(auctionId, status);
  const get = useCallback(
    () => (owner ? account.get(auctionId) : null) ?? device.get(auctionId),
    [owner, auctionId],
  );
  const ids = useSyncExternalStore(subscribe, get, device.getServerSnapshot);
  const toggle = useCallback((playerId: string) => {
    if (owner && account.get(auctionId)) account.toggle(auctionId, playerId);
    else device.toggle(auctionId, playerId);
  }, [owner, auctionId]);
  return [ids, toggle];
}

/** Where the list is saved, and the player whose last ★ change did not save. */
export function useShortlistStatus(auctionId: string, status: AuctionStatus): SaveStatus {
  const owner = useOwner(auctionId, status);
  const get = useCallback(() => (owner ? account.status(auctionId) : DEVICE), [owner, auctionId]);
  return useSyncExternalStore(subscribe, get, serverStatus);
}
