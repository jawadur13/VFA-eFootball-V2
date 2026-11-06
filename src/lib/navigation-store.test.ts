import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  beginLink,
  beginTransition,
  endLink,
  endTransition,
  getSnapshot,
  isBusy,
  resetNavigation,
  subscribe,
} from "./navigation-store";

beforeEach(() => resetNavigation());

describe("navigation store", () => {
  it("is idle to begin with", () => {
    expect(isBusy(getSnapshot())).toBe(false);
  });

  it("is busy while a link or any transition is in flight", () => {
    beginLink();
    expect(isBusy(getSnapshot())).toBe(true);
    endLink();
    expect(isBusy(getSnapshot())).toBe(false);

    beginTransition();
    beginTransition();
    endTransition();
    expect(isBusy(getSnapshot())).toBe(true);
    endTransition();
    expect(isBusy(getSnapshot())).toBe(false);
  });

  it("never counts transitions below zero", () => {
    endTransition();
    expect(getSnapshot().transitions).toBe(0);
  });

  it("notifies subscribers only on a real change, and stops after unsubscribe", () => {
    const listener = vi.fn();
    const off = subscribe(listener);
    beginLink();
    beginLink();
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    endLink();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("hands React a new object only when something changed", () => {
    const before = getSnapshot();
    endLink();
    expect(getSnapshot()).toBe(before);
    beginLink();
    expect(getSnapshot()).not.toBe(before);
  });
});
