"use client";
import { useContext, useSyncExternalStore } from "react";
import { followsLive, ServerAuctionStatus, type OpenAuctionStatus } from "./open-auction-status";

export type { OpenAuctionStatus } from "./open-auction-status";

type Snapshot = { status: OpenAuctionStatus | null; known: boolean };

const UNKNOWN: Snapshot = { status: null, known: false };

/*
  One subscription for the whole page, however many components ask: the web
  header, the app's tab bar and bid row, the home page and the dashboard used
  to open a query and a Realtime channel each. Started by the first component
  that watches, stopped when the last one unmounts.
*/
let snapshot: Snapshot = UNKNOWN;
const listeners = new Set<() => void>();
let stop: (() => void) | null = null;

function publish(next: Snapshot) {
  if (next.status === snapshot.status && next.known === snapshot.known) return;
  snapshot = next;
  for (const listener of listeners) listener();
}

function start(): () => void {
  let dead = false;
  let cleanup = () => {};

  /*
    Imported here, not at the top: the Supabase client is the largest script
    on the site, and a page whose server says no auction is open never loads
    it (docs/18, speed phase 2).
  */
  void import("@/lib/supabase-browser").then(({ browserClient }) => {
    if (dead) return;
    const sb = browserClient();
    let poll: ReturnType<typeof setInterval> | null = null;
    const stopPoll = () => {
      if (poll) clearInterval(poll);
      poll = null;
    };

    const load = () => {
      void sb
        .from("auctions")
        .select("status")
        .in("status", ["setup", "live", "paused", "finished"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data, error }) => {
          // On an error, keep the last known status.
          if (dead || error) return;
          publish({ status: (data?.status as OpenAuctionStatus | undefined) ?? null, known: true });
        });
    };

    load();
    const channel = sb
      .channel(`open-auction:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "auctions" }, load)
      .subscribe((state) => {
        if (dead) return;
        if (state === "SUBSCRIBED") {
          stopPoll();
          load();
        } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") {
          if (!poll) poll = setInterval(load, 30_000);
        }
      });

    cleanup = () => {
      stopPoll();
      void sb.removeChannel(channel);
    };
  });

  return () => {
    dead = true;
    cleanup();
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  stop ??= start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && stop) {
      stop();
      stop = null;
    }
  };
}

const noSubscribe = () => () => {};

/**
 * The status of the newest unconfirmed auction, for the nav and the banners.
 * null when there is no open auction; `known` tells that apart from "not read
 * yet".
 *
 * Under the public layout the server has already read it
 * (`ServerAuctionStatus`). Unless an auction is in setup, live or paused, that
 * answer stands and nothing loads in the browser; a new auction expires the
 * cache and rebuilds the page. Otherwise, and where there is no server value
 * (the dashboard), the browser reads it once and follows it by Realtime,
 * polling every 30 s if the channel fails.
 */
export function useOpenAuction(): { status: OpenAuctionStatus | null; known: boolean } {
  const server = useContext(ServerAuctionStatus);
  const watch = followsLive(server);
  const live = useSyncExternalStore(
    watch ? subscribe : noSubscribe,
    () => snapshot,
    () => UNKNOWN,
  );
  return watch ? live : { status: server ?? null, known: true };
}
