"use client";
import { useSyncExternalStore } from "react";
import { addSample, estimate, type ClockSample } from "../lib/clock";

/**
 * The server clock for this page (see lib/clock.ts): one per page, shared by
 * every countdown on it. Sampled through `auction_now()` (the database's
 * clock_timestamp(), the same clock that sets `ends_at`):
 *   - five quick samples when the page opens,
 *   - two more every 30 s,
 *   - three more whenever the tab comes back, the window gets focus, or the network returns.
 * Until a first good sample, `ready` is false and the countdowns say "Syncing…"
 * rather than guess; a round that gets nothing is retried after 2 s. If three
 * rounds in a row get nothing (about 6 s), the device clock is used (`approx`),
 * so a broken clock call never hides the timer for long.
 */

export type ClockState = { ready: boolean; approx: boolean; offsetMs: number; rttMs: number | null };

const NOT_READY: ClockState = Object.freeze({ ready: false, approx: false, offsetMs: 0, rttMs: null });
let state: ClockState = NOT_READY;
let samples: ClockSample[] = [];
let failedRounds = 0;
const listeners = new Set<() => void>();

function set(next: ClockState) {
  if (next.ready === state.ready && next.approx === state.approx && next.offsetMs === state.offsetMs && next.rttMs === state.rttMs) return;
  state = next;
  listeners.forEach((l) => l());
}

/** Server time now, in ms. */
export const serverNowMs = () => Date.now() + state.offsetMs;
export const clockState = () => state;

type Rpc = () => PromiseLike<{ data: unknown; error: unknown }>;

async function round(read: Rpc, n: number) {
  let got = 0;
  for (let i = 0; i < n; i++) {
    try {
      const sentAt = Date.now();
      const { data, error } = await read();
      const receivedAt = Date.now();
      if (error || typeof data !== "string") continue;
      const next = addSample(samples, { sentAt, receivedAt, serverAt: Date.parse(data) });
      if (next[next.length - 1]?.sentAt === sentAt) got++;
      samples = next;
    } catch { /* offline: try the next */ }
  }
  const e = estimate(samples);
  if (e) {
    failedRounds = 0;
    set({ ready: true, approx: false, offsetMs: e.offsetMs, rttMs: e.rttMs });
  } else if (got === 0 && ++failedRounds >= 3 && !state.ready) {
    set({ ready: true, approx: true, offsetMs: 0, rttMs: null });
  }
}

let users = 0;
let stop: (() => void) | null = null;

/** Starts sampling (counted: the last caller to stop ends it). Returns its stop. */
export function startServerClock(read: Rpc): () => void {
  users++;
  if (users === 1) {
    let running = false;
    let retry: ReturnType<typeof setTimeout> | null = null;
    const go = (n: number) => {
      if (running) return;
      running = true;
      void round(read, n).finally(() => {
        running = false;
        // Not synced yet: try again in 2 s rather than wait for the 30 s round.
        if (!state.ready && users > 0) retry = setTimeout(() => go(3), 2000);
      });
    };
    go(5);
    const every = setInterval(() => go(2), 30_000);
    const back = () => { if (document.visibilityState === "visible") go(3); };
    const focus = () => go(3);
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", focus);
    window.addEventListener("online", focus);
    stop = () => {
      clearInterval(every);
      if (retry) clearTimeout(retry);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
    };
  }
  return () => {
    users--;
    if (users === 0) { stop?.(); stop = null; }
  };
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const serverSnapshot = () => NOT_READY;

/** The clock's state for rendering ("Syncing…" until ready). Not ready on the server and while hydrating. */
export function useServerClock(): ClockState {
  return useSyncExternalStore(subscribe, clockState, serverSnapshot);
}

/** Subscribes outside React (presence reporting). */
export const onClockChange = subscribe;
