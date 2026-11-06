import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clientAddress,
  resetFallbackWarning,
  rateLimit,
  rateLimitShared,
  rateLimitStoreSize,
  resetRateLimits,
} from "./rate-limit";
import { RATE_LIMIT_SWEEP_AT } from "./limits";

/**
 * The limiter (audit SEC-4c).
 *
 * The in-memory path is still what the sign-in form and admin actions use, and
 * it is the fallback for the shared one, so its window arithmetic is pinned
 * here. The shared path is a single RPC; what is worth testing on this side is
 * that a failing RPC falls back instead of either refusing everybody or letting
 * everybody through.
 */

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-06T12:00:00Z"));
  resetRateLimits();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("in memory", () => {
  it("allows up to the limit within a window, then refuses", () => {
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 60_000).ok).toBe(true);
    const refused = rateLimit("k", 3, 60_000);
    expect(refused.ok).toBe(false);
    expect(refused.retryAfter).toBe(60);
  });

  it("counts keys separately", () => {
    rateLimit("a", 1, 60_000);
    expect(rateLimit("a", 1, 60_000).ok).toBe(false);
    expect(rateLimit("b", 1, 60_000).ok).toBe(true);
  });

  it("resets once the window has passed", () => {
    rateLimit("k", 1, 60_000);
    expect(rateLimit("k", 1, 60_000).ok).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(rateLimit("k", 1, 60_000).ok).toBe(true);
  });

  it("reports the seconds left in the window", () => {
    rateLimit("k", 1, 60_000);
    vi.advanceTimersByTime(45_500);
    expect(rateLimit("k", 1, 60_000).retryAfter).toBe(15);
  });

  it("sweeps expired windows once the map is large", () => {
    for (let i = 0; i < RATE_LIMIT_SWEEP_AT; i++) rateLimit(`old:${i}`, 1, 1_000);
    expect(rateLimitStoreSize()).toBe(RATE_LIMIT_SWEEP_AT);
    vi.advanceTimersByTime(1_001);
    rateLimit("fresh", 1, 1_000);
    expect(rateLimitStoreSize()).toBe(1);
  });

  it("does not sweep live windows", () => {
    for (let i = 0; i < RATE_LIMIT_SWEEP_AT; i++) rateLimit(`live:${i}`, 1, 60_000);
    rateLimit("fresh", 1, 60_000);
    expect(rateLimitStoreSize()).toBe(RATE_LIMIT_SWEEP_AT + 1);
  });
});

describe("shared", () => {
  it("allows when the database says so", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    expect((await rateLimitShared("chat:1.2.3.4", 10, 300_000, rpc)).ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith("chat:1.2.3.4", 10, 300);
  });

  it("refuses when the database says so, with the seconds to the next window", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    // 12:00:00 UTC is on a five-minute boundary; 90 seconds in leaves 210.
    vi.advanceTimersByTime(90_000);
    const result = await rateLimitShared("chat:1.2.3.4", 10, 300_000, rpc);
    expect(result).toEqual({ ok: false, retryAfter: 210 });
  });

  it("falls back to the in-memory limiter when the RPC errors", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: "down" } });
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await rateLimitShared("k", 1, 60_000, rpc)).ok).toBe(true);
    expect((await rateLimitShared("k", 1, 60_000, rpc)).ok).toBe(false);
    quiet.mockRestore();
  });

  it("falls back when the RPC throws", async () => {
    const rpc = vi.fn().mockRejectedValue(new Error("SUPABASE_SECRET_KEY is not set"));
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await rateLimitShared("k", 1, 60_000, rpc)).ok).toBe(true);
    expect((await rateLimitShared("k", 1, 60_000, rpc)).ok).toBe(false);
    quiet.mockRestore();
  });

  it("says the fallback is in use once per process, not on every request", async () => {
    resetFallbackWarning();
    const rpc = vi.fn().mockRejectedValue(new Error("down"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    for (let i = 0; i < 5; i++) await rateLimitShared(`k${i}`, 1, 60_000, rpc);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(error).not.toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
  });
});

describe("the client's address", () => {
  const h = (init: Record<string, string>) => new Headers(init);

  it("prefers the platform's own header, which a client cannot set", () => {
    expect(
      clientAddress(
        h({
          "x-vercel-forwarded-for": "203.0.113.9",
          "x-real-ip": "198.51.100.1",
          "x-forwarded-for": "1.1.1.1, 203.0.113.9",
        }),
      ),
    ).toBe("203.0.113.9");
  });

  it("then x-real-ip", () => {
    expect(
      clientAddress(h({ "x-real-ip": "198.51.100.1", "x-forwarded-for": "1.1.1.1" })),
    ).toBe("198.51.100.1");
  });

  it("then the first x-forwarded-for value", () => {
    expect(clientAddress(h({ "x-forwarded-for": " 1.1.1.1 , 2.2.2.2" }))).toBe("1.1.1.1");
  });

  it("is null when there is nothing", () => {
    expect(clientAddress(h({}))).toBeNull();
  });
});
