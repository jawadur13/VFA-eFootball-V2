import { describe, it, expect, vi } from "vitest";
import { onlineSnapshot, subscribeOnline, OFFLINE_MESSAGE } from "./online-status";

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

describe("OFFLINE_MESSAGE", () => {
  it("says what the page is showing", () => {
    expect(OFFLINE_MESSAGE).toBe("You're offline — showing the last loaded page.");
  });
});
