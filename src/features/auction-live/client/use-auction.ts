"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { applyChange, currentLot, remainingMs, type Change, type Snapshot } from "../lib/snapshot";
import { loadClubs, loadSnapshot } from "./load";
import { clockState, onClockChange, serverNowMs, startServerClock } from "./server-clock";
import type { DeviceReport } from "../lib/clock";

const UNAVAILABLE = "Live updates are unavailable — refreshing every few seconds.";

type Payload = { eventType: string; new: unknown; old: unknown };

/** One open page, for the admin's clock check (Realtime presence; nothing is stored). */
type Device = DeviceReport;
type DeviceKind = DeviceReport["kind"];

/**
 * One auction, live. Loads a snapshot, applies Realtime changes on top, reloads
 * everything after a reconnect, measures the server clock, and pokes
 * auction_tick when a countdown or the gap between players runs out (§6.2).
 */
export function useAuction(id: string | null, opts: { tickJitterMs?: number; kind?: DeviceKind; watchDevices?: boolean } = {}) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const kind = opts.kind ?? "viewer";
  const watchDevices = opts.watchDevices ?? false;
  const snapRef = useRef<Snapshot | null>(null);
  const reloadFn = useRef<() => void>(() => {});
  // The database's clock (server-clock.ts): every countdown on every device counts from it.
  const serverNow = useCallback(() => serverNowMs(), []);

  // Everything that changes the snapshot goes through here so snapRef is always current.
  const commit = useCallback((next: Snapshot | null) => { snapRef.current = next; setSnap(next); }, []);

  const reload = useCallback(() => { reloadFn.current(); }, []);

  // Sample the server clock while this page is open (shared by every countdown on it).
  useEffect(() => {
    const sb = browserClient();
    return startServerClock(() => sb.rpc("auction_now"));
  }, []);

  // Snapshot + Realtime. Deltas that arrive while a load is in flight are buffered
  // and replayed over the loaded snapshot; stale loads (older ticket, other id) are dropped.
  useEffect(() => {
    if (!id) { reloadFn.current = () => {}; return; }

    const sb = browserClient();
    let ticket = 0;
    let pending = false;
    let dead = false;
    let buffer: Change[] = [];
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;

    const scheduleClubs = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        loadClubs(id).then(
          (clubs) => {
            const cur = snapRef.current;
            if (!dead && cur) commit({ ...cur, clubs });
          },
          (e: Error) => { if (!dead) setError(e.message); },
        );
      }, 150);
    };

    const load = () => {
      if (dead) return;
      const mine = ++ticket;
      pending = true;
      loadSnapshot(id).then(
        (loaded) => {
          // A superseded result is still fine for the first paint (nothing shown yet).
          const superseded = mine !== ticket;
          if (dead || (superseded && snapRef.current)) return;
          let next = loaded;
          let refresh = false;
          for (const c of buffer) {
            const r = applyChange(next, c);
            next = r.next;
            refresh = refresh || r.refreshClubs;
          }
          if (!superseded) { buffer = []; pending = false; }
          commit(next);
          setError(null);
          if (refresh) scheduleClubs();
        },
        (e: Error) => {
          if (dead || mine !== ticket) return;
          pending = false;
          buffer = [];
          setError(e.message);
        },
      );
    };
    reloadFn.current = load;

    // Players added to the pool arrive without their names (Realtime carries no
    // joins), so a burst of additions is followed by one quiet full reload.
    let reloadTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleReload = () => {
      if (reloadTimer) clearTimeout(reloadTimer);
      reloadTimer = setTimeout(load, 400);
    };

    const onChange = (table: Change["table"]) => (p: Payload) => {
      const change = (p.eventType === "DELETE"
        ? { table, eventType: "DELETE", old: p.old }
        : { table, eventType: p.eventType, new: p.new }) as Change;
      if (table === "auction_lots" && p.eventType === "INSERT") scheduleReload();
      const cur = snapRef.current;
      if (pending || !cur) { buffer.push(change); return; }
      const { next, refreshClubs } = applyChange(cur, change);
      commit(next);
      if (refreshClubs) scheduleClubs();
    };

    const stopPoll = () => { if (poll) { clearInterval(poll); poll = null; } };
    load();
    // Club changes (auction_clubs) are not broadcast; during setup, refresh now and then.
    const setupPoll = setInterval(() => {
      if (snapRef.current?.auction.status === "setup") load();
    }, 30_000);
    // Each page tells the admin's clock check how well its clock is synced (presence only, never stored).
    const channel = sb.channel(`auction:${id}`, { config: { presence: { key: crypto.randomUUID() } } })
      .on("postgres_changes", { event: "*", schema: "public", table: "auctions", filter: `id=eq.${id}` }, onChange("auctions"))
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_lots", filter: `auction_id=eq.${id}` }, onChange("auction_lots"))
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_bids", filter: `auction_id=eq.${id}` }, onChange("auction_bids"))
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_categories", filter: `auction_id=eq.${id}` }, onChange("auction_categories"))
      .on("presence", { event: "sync" }, () => {
        if (!watchDevices || dead) return;
        const all = Object.values(channel.presenceState<Device>()).flat();
        setDevices(all.map((d) => ({ kind: d.kind, ready: d.ready, approx: d.approx, rttMs: d.rttMs })));
      })
      .subscribe((status) => {
        if (dead) return;
        if (status === "SUBSCRIBED") { stopPoll(); load(); report(); }
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setError(UNAVAILABLE);
          if (!poll) poll = setInterval(load, 5000);
        }
      });
    // The clock's quality, re-sent when it changes (at most every few seconds).
    let lastReport = "";
    const report = () => {
      const c = clockState();
      const me: Device = { kind, ready: c.ready, approx: c.approx, rttMs: c.rttMs === null ? null : Math.round(c.rttMs) };
      const key = JSON.stringify(me);
      if (key === lastReport) return;
      lastReport = key;
      void channel.track(me).catch(() => { lastReport = ""; });
    };
    const offClock = onClockChange(report);

    // Back to the tab after a while: the phone may have slept through bids, so read everything again.
    let hiddenAt = 0;
    const onVisible = () => {
      if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > 2000) load();
      hiddenAt = 0;
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      dead = true;
      offClock();
      document.removeEventListener("visibilitychange", onVisible);
      commit(null);
      setError(null);
      if (refreshTimer) clearTimeout(refreshTimer);
      if (reloadTimer) clearTimeout(reloadTimer);
      clearInterval(setupPoll);
      stopPoll();
      void sb.removeChannel(channel);
    };
  }, [id, commit, kind, watchDevices]);

  // Tick when a countdown or the gap ends; idempotent server-side, throttled here.
  useEffect(() => {
    if (!id) return;
    const sb = browserClient();
    let last = 0;
    const jitter = opts.tickJitterMs ?? 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const t = setInterval(() => {
      const s = snapRef.current;
      if (!s || s.auction.status !== "live") return;
      const now = serverNow();
      const left = remainingMs(s, now);
      const gapOver = !currentLot(s) && (!s.auction.next_lot_at || Date.parse(s.auction.next_lot_at) <= now);
      if ((left === 0 || gapOver) && Date.now() - last > 1000) {
        last = Date.now();
        const h = setTimeout(() => {
          timers.delete(h);
          void Promise.resolve(sb.rpc("auction_tick", { p_auction: id })).catch(() => {});
        }, Math.random() * jitter);
        timers.add(h);
      }
    }, 250);
    return () => { clearInterval(t); timers.forEach(clearTimeout); timers.clear(); };
  }, [id, serverNow, opts.tickJitterMs]);

  return { snap, serverNow, error, reload, devices };
}
