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
 * Where it has to be real — the public chat endpoint, which spends money on
 * every request — `rateLimitShared` counts in Postgres instead (migration 0044),
 * and falls back to this map only if the database cannot be reached.
 */

type Window = { count: number; resetAt: number };

const hits = new Map<string, Window>();

/** How large the map may grow before expired windows are swept out. */
export const SWEEP_AT = 5000;

/** Keep the map from growing without bound on a long-lived instance. */
function sweep(now: number) {
  if (hits.size < SWEEP_AT) return;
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

/** For tests: how many windows the in-memory map holds. */
export function rateLimitStoreSize(): number {
  return hits.size;
}

/** For tests: forget everything. */
export function resetRateLimits(): void {
  hits.clear();
}

/**
 * The database call behind `rateLimitShared`, as a seam for tests. Resolves to
 * the RPC's `{ data, error }`; may also throw (no service key configured).
 */
export type HitRpc = (
  key: string,
  limit: number,
  windowSeconds: number,
) => Promise<{ data: boolean | null; error: { message: string } | null }>;

const hitRpc: HitRpc = async (key, limit, windowSeconds) => {
  // Imported lazily so this module stays importable where no database client
  // can be built (the unit tests).
  const { serviceClient } = await import("@/server/db");
  return serviceClient().rpc("hit_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
};

let warnedFallback = false;

/** Test seam: forget that the fallback warning was already given. */
export function resetFallbackWarning(): void {
  warnedFallback = false;
}

/**
 * The same limit, counted in Postgres so every instance shares one counter.
 *
 * `hit_rate_limit` (migration 0044) is one atomic upsert: a burst spread over
 * several serverless instances is counted once, and a cold start does not
 * forget it. Windows are fixed and aligned (to midnight in Dhaka, which for a
 * five-minute window is the same as the epoch), so `retryAfter` is simply the
 * time to the next boundary.
 *
 * **If the database cannot answer, this falls back to the in-memory limiter**
 * rather than refusing everybody (the site's own outage would become the
 * assistant's) or letting everybody through (the outage would become a bill).
 */
export async function rateLimitShared(
  key: string,
  limit: number,
  windowMs: number,
  rpc: HitRpc = hitRpc,
): Promise<RateLimitResult> {
  const windowSeconds = Math.max(1, Math.round(windowMs / 1000));
  try {
    const { data, error } = await rpc(key, limit, windowSeconds);
    if (error || typeof data !== "boolean") {
      throw new Error(error?.message ?? "hit_rate_limit returned no answer");
    }
    if (data) return { ok: true, retryAfter: 0 };
    return { ok: false, retryAfter: secondsToNextWindow(windowSeconds) };
  } catch (error) {
    if (!warnedFallback) {
      warnedFallback = true;
      console.warn("rate limit: shared counter unavailable, counting locally (said once per process):", error);
    }
    return rateLimit(key, limit, windowMs);
  }
}

/** Dhaka is UTC+6 with no DST; windows are aligned to its midnight. */
const DHAKA_OFFSET_S = 6 * 60 * 60;

function secondsToNextWindow(windowSeconds: number, now = Date.now()): number {
  const local = Math.floor(now / 1000) + DHAKA_OFFSET_S;
  const left = windowSeconds - (local % windowSeconds);
  return Math.max(1, left);
}

type HeaderSource = { get(name: string): string | null };

/**
 * Best-effort client address, from the request's headers.
 *
 * `x-vercel-forwarded-for` first: Vercel sets it at its edge and overwrites
 * whatever the client sent, so it cannot be spoofed on that platform. Then
 * `x-real-ip`, which a reverse proxy sets the same way. The first value of
 * `x-forwarded-for` is last, because it is whatever the client claimed — a
 * script can put a fresh address in it on every request, and a limiter keyed
 * on it alone is no limiter.
 *
 * It identifies a caller rather than authenticating one, which is all a
 * rate-limit key needs to be.
 */
export function clientAddress(headerList: HeaderSource): string | null {
  const vercel = headerList.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercel) return vercel;
  const real = headerList.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || null;
}

/** `prefix:<address>`, for the current request. */
export async function clientKey(prefix: string): Promise<string> {
  return `${prefix}:${clientAddress(await headers()) ?? "unknown"}`;
}
