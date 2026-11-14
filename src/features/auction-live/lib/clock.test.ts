import { describe, expect, it } from "vitest";
import { addSample, clockCheck, estimate, KEEP, shownMs, untilNextSecond, type ClockSample } from "./clock";

/** A device whose clock is `skew` ms behind the server, with a trip out and back. */
const sample = (at: number, skew: number, out: number, back: number): ClockSample => ({
  sentAt: at, serverAt: at + skew + out, receivedAt: at + out + back,
});

describe("clock estimate", () => {
  it("finds a 10 s slow device from one even round trip", () => {
    const e = estimate(addSample([], sample(1000, 10_000, 50, 50)));
    expect(e?.offsetMs).toBe(10_000);
    expect(e?.rttMs).toBe(100);
  });

  it("trusts the quickest samples over a lopsided slow one", () => {
    let w: ClockSample[] = [];
    w = addSample(w, sample(0, 10_000, 900, 100)); // slow out: alone it would be 400 ms off
    w = addSample(w, sample(2000, 10_000, 40, 40));
    w = addSample(w, sample(4000, 10_000, 30, 35));
    w = addSample(w, sample(6000, 10_000, 45, 40));
    expect(Math.abs(estimate(w)!.offsetMs - 10_000)).toBeLessThan(10);
  });

  it("drops samples slower than the limit, and broken ones", () => {
    expect(addSample([], sample(0, 0, 1000, 1000))).toHaveLength(0);
    expect(addSample([], { sentAt: 10, receivedAt: 5, serverAt: 7 })).toHaveLength(0);
    expect(addSample([], { sentAt: 0, receivedAt: 5, serverAt: Number.NaN })).toHaveLength(0);
  });

  it("keeps only the most recent samples", () => {
    let w: ClockSample[] = [];
    for (let i = 0; i < KEEP + 3; i++) w = addSample(w, sample(i * 1000, 0, 20, 20));
    expect(w).toHaveLength(KEEP);
    expect(w[0].sentAt).toBe(3000);
  });

  it("is null before any good sample", () => expect(estimate([])).toBeNull());
});

describe("what a countdown shows", () => {
  it("never shows more than the full timer", () => expect(shownMs(20_400, 20)).toBe(20_000));
  it("never shows less than 0", () => expect(shownMs(-300, 20)).toBe(0));
  it("passes a normal value through, and nothing through", () => {
    expect(shownMs(9_200, 20)).toBe(9_200);
    expect(shownMs(null, 20)).toBeNull();
  });
  it("waits until the whole second changes", () => {
    expect(untilNextSecond(9_200)).toBe(200);
    expect(untilNextSecond(9_000)).toBe(1000);
  });
});

describe("clockCheck", () => {
  it("counts pages by kind and finds the worst synced one", () => {
    const r = clockCheck([
      { kind: "manager", ready: true, approx: false, rttMs: 120 },
      { kind: "manager", ready: true, approx: false, rttMs: 300 },
      { kind: "viewer", ready: true, approx: false, rttMs: 80 },
      { kind: "admin", ready: true, approx: false, rttMs: 60 },
    ]);
    expect(r).toEqual({ total: 4, admin: 1, manager: 2, viewer: 1, worstMs: 150, flagged: 0, managersFlagged: 0 });
  });
  it("flags pages not synced, on their own clock, or too loose", () => {
    const r = clockCheck([
      { kind: "manager", ready: false, approx: false, rttMs: null },
      { kind: "viewer", ready: true, approx: true, rttMs: null },
      { kind: "manager", ready: true, approx: false, rttMs: 1200 },
    ]);
    expect(r.flagged).toBe(3);
    expect(r.managersFlagged).toBe(2);
    expect(r.worstMs).toBe(0);
  });
});
