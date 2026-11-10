"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useOpenAuction } from "@/features/auction-live/client/use-open-auction";
import { useShell } from "@/lib/use-shell";
import { AUCTION_UNKNOWN, type AuctionState } from "./nav-model";

/*
  The website's auction status, as a tiny external store.

  Only the website needs it: the app shell has its own subscription in the tab
  bar. So the subscription lives in <AuctionFeed>, which the header mounts only
  once it knows (after hydration) that this is the website, and everything else
  reads the store. It is module state, so a client navigation keeps the last
  known status and the strip never drops back to its neutral label.
*/
let state: AuctionState = AUCTION_UNKNOWN;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The status the website shows; unknown on the server and while hydrating. */
export function useWebAuction(): AuctionState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => AUCTION_UNKNOWN,
  );
}

const noSubscribe = () => () => {};

/**
 * True only after hydration, and only in the website shell. While hydrating,
 * both hooks return their server values, so nothing subscribes in the app
 * shell even for the one render before the real shell is read.
 */
export function useIsHydratedWeb(): boolean {
  const shell = useShell();
  const hydrated = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  return hydrated && shell === "web";
}

/** Owns the website's one auction subscription; renders nothing. */
export function AuctionFeed() {
  const { status, known } = useOpenAuction();
  useEffect(() => {
    if (!known || (state.known && state.status === status)) return;
    state = { known: true, status };
    for (const listener of listeners) listener();
  }, [known, status]);
  return null;
}
