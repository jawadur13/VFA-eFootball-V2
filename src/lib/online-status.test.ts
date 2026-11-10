import { describe, it, expect, vi } from "vitest";
import {
  onlineSnapshot,
  subscribeOnline,
  retryAction,
  refreshOnReconnect,
  OFFLINE_MESSAGE,
  STILL_OFFLINE_MESSAGE,
} from "./online-status";

describe("onlineSnapshot", () => {
  it("reads navigator.onLine", () => {
    expect(onlineSnapshot({ onLine: true })).toBe(true);
    expect(onlineSnapshot({ onLine: false })).toBe(false);
  });

  it("assumes online when the browser does not say", () => {
    // Old engines and odd webviews: a false "offline" is worse than a missed one.
    expect(onlineSnapshot(undefined)).toBe(true);
    expect(onlineSnapshot({} as { onLine?: boolean })).toBe(true);
  });
});

describe("subscribeOnline", () => {
  it("notifies on both online and offline", () => {
    const target = new EventTarget();
    const notify = vi.fn();
    subscribeOnline(notify, target);
    target.dispatchEvent(new Event("offline"));
    target.dispatchEvent(new Event("online"));
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it("ignores other events", () => {
    const target = new EventTarget();
    const notify = vi.fn();
    subscribeOnline(notify, target);
    target.dispatchEvent(new Event("focus"));
    expect(notify).not.toHaveBeenCalled();
  });

  it("stops listening once unsubscribed", () => {
    const target = new EventTarget();
    const notify = vi.fn();
    const off = subscribeOnline(notify, target);
    off();
    target.dispatchEvent(new Event("offline"));
    expect(notify).not.toHaveBeenCalled();
  });
});

describe("retryAction", () => {
  it("refreshes when the browser is back online", () => {
    expect(retryAction(true)).toBe("refresh");
  });

  it("stays on the page while still offline", () => {
    // router.refresh() offline makes Next fall back to a hard navigation,
    // which lands on the browser's own offline error page.
    expect(retryAction(false)).toBe("still-offline");
  });
});

describe("refreshOnReconnect", () => {
  it("refreshes once on the offline → online transition", () => {
    expect(refreshOnReconnect(true, true)).toBe(true);
  });

  it("does nothing on an online event that was not preceded by offline", () => {
    expect(refreshOnReconnect(false, true)).toBe(false);
  });

  it("does nothing while still offline", () => {
    expect(refreshOnReconnect(true, false)).toBe(false);
    expect(refreshOnReconnect(false, false)).toBe(false);
  });
});

describe("STILL_OFFLINE_MESSAGE", () => {
  it("is short", () => {
    expect(STILL_OFFLINE_MESSAGE).toBe("Still offline");
  });
});

describe("OFFLINE_MESSAGE", () => {
  it("says what the page is showing", () => {
    expect(OFFLINE_MESSAGE).toBe("You're offline — showing the last loaded page.");
  });
});
