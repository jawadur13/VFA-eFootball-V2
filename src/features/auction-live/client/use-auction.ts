"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { applyChange, currentLot, remainingMs, type Change, type Snapshot } from "../lib/snapshot";
import { loadClubs, loadSnapshot } from "./load";

/**
 * One auction, live. Loads a snapshot, applies Realtime changes on top, reloads
 * everything after a reconnect, measures the server clock, and pokes
 * auction_tick when a countdown or the gap between players runs out (§6.2).
 */
export function useAuction(id: string | null, opts: { tickJitterMs?: number } = {}) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const offset = useRef(0);
  const snapRef = useRef<Snapshot | null>(null);
  useEffect(() => { snapRef.current = snap; }, [snap]);
  const serverNow = useCallback(() => Date.now() + offset.current, []);

  const reload = useCallback(() => {
    if (!id) return;
    loadSnapshot(id).then((s) => { setSnap(s); setError(null); }, (e: Error) => setError(e.message));
  }, [id]);

  // Server clock offset, now and every minute.
  useEffect(() => {
    const sb = browserClient();
    const sync = async () => {
      const t0 = Date.now();
      const { data } = await sb.rpc("auction_now");
      const t1 = Date.now();
      if (data) offset.current = Date.parse(data as string) - (t0 + t1) / 2;
    };
    void sync();
    const t = setInterval(sync, 60_000);
    return () => clearInterval(t);
  }, []);

  // Snapshot + Realtime. A (re)subscribe reloads, so a dropped phone never shows stale numbers.
  useEffect(() => {
    if (!id) return;
    const sb = browserClient();
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const onChange = (table: Change["table"]) => (p: { eventType: string; new: unknown }) => {
      setSnap((s) => {
        if (!s) return s;
        const { next, refreshClubs } = applyChange(s, { table, eventType: p.eventType, new: p.new } as Change);
        if (refreshClubs) {
          if (refreshTimer) clearTimeout(refreshTimer);
          refreshTimer = setTimeout(() => loadClubs(id).then((clubs) => setSnap((x) => (x ? { ...x, clubs } : x))), 150);
        }
        return next;
      });
    };
    const channel = sb.channel(`auction:${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "auctions", filter: `id=eq.${id}` }, onChange("auctions"))
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_lots", filter: `auction_id=eq.${id}` }, onChange("auction_lots"))
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_bids", filter: `auction_id=eq.${id}` }, onChange("auction_bids"))
      .subscribe((status) => { if (status === "SUBSCRIBED") reload(); });
    return () => { if (refreshTimer) clearTimeout(refreshTimer); void sb.removeChannel(channel); };
  }, [id, reload]);

  // Tick when a countdown or the gap ends; idempotent server-side, throttled here.
  useEffect(() => {
    if (!id) return;
    const sb = browserClient();
    let last = 0;
    const jitter = opts.tickJitterMs ?? 0;
    const t = setInterval(() => {
      const s = snapRef.current;
      if (!s || s.auction.status !== "live") return;
      const now = serverNow();
      const left = remainingMs(s, now);
      const gapOver = !currentLot(s) && (!s.auction.next_lot_at || Date.parse(s.auction.next_lot_at) <= now);
      if ((left === 0 || gapOver) && Date.now() - last > 1000) {
        last = Date.now();
        setTimeout(() => void sb.rpc("auction_tick", { p_auction: id }), Math.random() * jitter);
      }
    }, 250);
    return () => clearInterval(t);
  }, [id, serverNow, opts.tickJitterMs]);

  return { snap, serverNow, error, reload };
}
