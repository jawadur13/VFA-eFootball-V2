import "server-only";

import { headers } from "next/headers";

/**
 * A fixed-window rate limiter, in memory.
 *
 * **Be honest about what this is.** It counts per server instance, so on a
 * platform that runs several it is a speed bump rather than a wall, and a
 * restart forgets everything. It is here because the alternative — a Redis or
 * a database round trip on every request — is disproportionate for a league
 * with a few dozen accounts, and because the real defence is elsewhere:
 * Supabase Auth applies its own sign-in limits server-side, and every mutation
 * is behind RLS regardless of how often it is attempted.
 *
 * What it does buy: a naive password-guessing loop from one machine is stopped
 * in seconds, and a runaway client cannot hammer the database through an admin
 * action.
 *
 * If this ever needs to be real, replace `hits` with a shared store; the
 * interface does not change.
 */

type Window = { count: number; resetAt: number };

const hits = new Map<string, Window>();

/** Keep the map from growing without bound on a long-lived instance. */
function sweep(now: number) {
  if (hits.size < 5000) return;
  for (const [key, window] of hits) {
    if (window.resetAt <= now) hits.delete(key);
  }
}

export type RateLimitResult = {
  ok: boolean;
  /** Seconds until the window resets — for the message shown to the person. */
  retryAfter: number;
};

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const window = hits.get(key);
  if (!window || window.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }

  window.count += 1;
  if (window.count > limit) {
    return { ok: false, retryAfter: Math.ceil((window.resetAt - now) / 1000) };
  }
  return { ok: true, retryAfter: 0 };
}

/** Clear a key — used after a successful sign-in, so one typo costs nothing. */
export function clearRateLimit(key: string): void {
  hits.delete(key);
}

/**
 * Best-effort client address.
 *
 * Behind a proxy this is a header the client cannot set directly but an
 * upstream can, so it identifies a caller rather than authenticating one —
 * which is all a rate-limit key needs to be.
 */
export async function clientKey(prefix: string): Promise<string> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim();
  const real = headerList.get("x-real-ip");
  return `${prefix}:${forwarded || real || "unknown"}`;
}
