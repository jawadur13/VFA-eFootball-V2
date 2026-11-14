/**
 * The server clock, as seen from this device. Every countdown is `ends_at` (the
 * database's clock) minus "now", so "now" must be the database's time, not the
 * phone's: a phone 10 s slow would show 20 where the server has 10.
 *
 * One request can be slow on the way out and fast on the way back (or the
 * reverse), and the midpoint guess is then off by up to half the round trip. So
 * the clock keeps a few recent samples and trusts the quickest ones: the
 * shorter the round trip, the smaller the possible error.
 */

/** One round trip: device time sent, device time received, server time read in between. */
export type ClockSample = { sentAt: number; receivedAt: number; serverAt: number };

export type ClockEstimate = {
  /** Add to Date.now() to get server time. */
  offsetMs: number;
  /** The round trip of the best sample: the time shown can be off by at most half of it. */
  rttMs: number;
};

/** Samples slower than this are thrown away: the guess they give is too loose. */
export const MAX_RTT_MS = 1500;
/** How many recent good samples are kept. */
export const KEEP = 8;

const rtt = (s: ClockSample) => s.receivedAt - s.sentAt;
const offset = (s: ClockSample) => s.serverAt - (s.sentAt + s.receivedAt) / 2;

/** Adds a sample to the window, dropping slow or broken ones and the oldest beyond KEEP. */
export function addSample(window: readonly ClockSample[], s: ClockSample): ClockSample[] {
  const r = rtt(s);
  if (!Number.isFinite(s.serverAt) || r < 0 || r > MAX_RTT_MS) return [...window];
  return [...window, s].slice(-KEEP);
}

/**
 * The offset from the window: the median of the (up to) three quickest samples,
 * so one lucky or unlucky reading cannot move the clock. Null with no samples.
 */
export function estimate(window: readonly ClockSample[]): ClockEstimate | null {
  if (window.length === 0) return null;
  const best = [...window].sort((a, b) => rtt(a) - rtt(b)).slice(0, 3);
  const offsets = best.map(offset).sort((a, b) => a - b);
  return { offsetMs: offsets[Math.floor(offsets.length / 2)], rttMs: rtt(best[0]) };
}

/**
 * What a countdown may show: never above the player's full timer (no rule ever
 * gives more), never below 0. Null when there is nothing to count.
 */
export function shownMs(remaining: number | null, timerSeconds: number): number | null {
  if (remaining === null) return null;
  return Math.max(0, Math.min(remaining, timerSeconds * 1000));
}

/** Milliseconds until the shown whole second changes (ceil), so every screen flips together. */
export function untilNextSecond(ms: number): number {
  const into = ms % 1000;
  return into === 0 ? 1000 : into;
}

/** One open page, as it reports itself to the admin's clock check. */
export type DeviceReport = { kind: "admin" | "manager" | "viewer"; ready: boolean; approx: boolean; rttMs: number | null };

/** A device whose countdown may be more than this far from the server's is flagged. */
export const FLAG_MS = 500;

/**
 * The admin's clock check: how many pages are open, by kind, and the worst a
 * synced one could be off (half its best round trip). A page not synced yet, on
 * its own clock, or possibly more than FLAG_MS off is flagged.
 */
export function clockCheck(devices: readonly DeviceReport[]) {
  const by = { admin: 0, manager: 0, viewer: 0 };
  let worstMs = 0;
  let flagged = 0;
  let managersFlagged = 0;
  for (const d of devices) {
    by[d.kind]++;
    const err = d.rttMs === null ? null : Math.round(d.rttMs / 2);
    const bad = !d.ready || d.approx || err === null || err > FLAG_MS;
    if (bad) { flagged++; if (d.kind === "manager") managersFlagged++; }
    else worstMs = Math.max(worstMs, err);
  }
  return { total: devices.length, ...by, worstMs, flagged, managersFlagged };
}
