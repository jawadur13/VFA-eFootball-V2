"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";

export type OpenAuctionStatus = "setup" | "live" | "paused" | "finished";

async function readStatus(): Promise<OpenAuctionStatus | null> {
  const { data, error } = await browserClient()
    .from("auctions").select("status").in("status", ["setup", "live", "paused", "finished"])
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("Could not look up the auction.");
  return (data?.status as OpenAuctionStatus | undefined) ?? null;
}

/**
 * The status of the newest unconfirmed auction, for the nav and the dashboard
 * banner. Read once, then kept fresh by Realtime; polls every 30 s if the
 * channel fails. null until known, or when there is no open auction;
 * `known` tells those two apart (false until the first read succeeds).
 */
export function useOpenAuction(): { status: OpenAuctionStatus | null; known: boolean } {
  const [{ status, known }, setState] = useState<{
    status: OpenAuctionStatus | null;
    known: boolean;
  }>({ status: null, known: false });

  useEffect(() => {
    const sb = browserClient();
    let dead = false;
    let poll: ReturnType<typeof setInterval> | null = null;

    const load = () => {
      readStatus().then(
        (s) => { if (!dead) setState({ status: s, known: true }); },
        () => { /* keep the last known status */ },
      );
    };
    const stopPoll = () => { if (poll) { clearInterval(poll); poll = null; } };

    load();
    // Unique name: the nav and the banner each mount this hook.
    const channel = sb.channel(`open-auction:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "auctions" }, load)
      .subscribe((s) => {
        if (dead) return;
        if (s === "SUBSCRIBED") { stopPoll(); load(); }
        else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") {
          if (!poll) poll = setInterval(load, 30_000);
        }
      });

    return () => {
      dead = true;
      stopPoll();
      void sb.removeChannel(channel);
    };
  }, []);

  return { status, known };
}
