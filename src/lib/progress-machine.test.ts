import { describe, expect, it } from "vitest";
import {
  CEILING,
  IDLE,
  START_VALUE,
  complete,
  reset,
  start,
  trickle,
} from "./progress-machine";

describe("progress machine", () => {
  it("jumps on start and ignores a second start", () => {
    const running = start(IDLE);
    expect(running).toEqual({ status: "running", value: START_VALUE });
    const later = trickle(running);
    expect(start(later)).toBe(later);
  });

  it("trickles forward, never backwards, never past the ceiling", () => {
    let state = start(IDLE);
    let last = state.value;
    for (let i = 0; i < 200; i++) {
      state = trickle(state);
      expect(state.value).toBeGreaterThanOrEqual(last);
      expect(state.value).toBeLessThanOrEqual(CEILING);
      last = state.value;
    }
    expect(last).toBeGreaterThan(0.9);
  });

  it("does not trickle when idle or finishing", () => {
    expect(trickle(IDLE)).toBe(IDLE);
    const done = complete(start(IDLE));
    expect(trickle(done)).toBe(done);
  });

  it("completes to 1 only after a start", () => {
    expect(complete(IDLE)).toBe(IDLE);
    expect(complete(start(IDLE))).toEqual({ status: "finishing", value: 1 });
  });

  it("resets to idle", () => {
    expect(reset()).toEqual(IDLE);
  });
});
