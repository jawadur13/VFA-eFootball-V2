import { describe, expect, it, vi } from "vitest";
import { createShortlistStore, shortlistKey } from "./shortlist";

function memoryStorage(init: Record<string, string> = {}) {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
  };
}

describe("shortlist store", () => {
  it("is empty on the server and before anything is saved", () => {
    const store = createShortlistStore({ storage: () => memoryStorage() });
    expect(store.getServerSnapshot()).toEqual([]);
    expect(store.get("a1")).toEqual([]);
  });

  it("toggles a player on and off, per auction, and saves it", () => {
    const storage = memoryStorage();
    const store = createShortlistStore({ storage: () => storage });
    store.toggle("a1", "p1");
    store.toggle("a1", "p2");
    store.toggle("a2", "p9");
    expect(store.get("a1")).toEqual(["p1", "p2"]);
    expect(store.get("a2")).toEqual(["p9"]);
    expect(JSON.parse(storage.data.get(shortlistKey("a1"))!)).toEqual(["p1", "p2"]);
    store.toggle("a1", "p1");
    expect(store.get("a1")).toEqual(["p2"]);
  });

  it("returns the same array until something changes (useSyncExternalStore needs that)", () => {
    const storage = memoryStorage({ [shortlistKey("a1")]: '["p1"]' });
    const store = createShortlistStore({ storage: () => storage });
    const first = store.get("a1");
    expect(store.get("a1")).toBe(first);
    store.toggle("a1", "p2");
    expect(store.get("a1")).not.toBe(first);
  });

  it("ignores a corrupt or foreign value", () => {
    const storage = memoryStorage({ [shortlistKey("a1")]: "{not json", [shortlistKey("a2")]: '{"x":1}', [shortlistKey("a3")]: '["p1",2,null,"p1"]' });
    const store = createShortlistStore({ storage: () => storage });
    expect(store.get("a1")).toEqual([]);
    expect(store.get("a2")).toEqual([]);
    expect(store.get("a3")).toEqual(["p1"]);
  });

  it("keeps working in memory when storage is blocked", () => {
    const blocked = {
      getItem: () => { throw new Error("SecurityError"); },
      setItem: () => { throw new Error("SecurityError"); },
    };
    const store = createShortlistStore({ storage: () => blocked });
    expect(store.get("a1")).toEqual([]);
    store.toggle("a1", "p1");
    expect(store.get("a1")).toEqual(["p1"]);
  });

  it("clears one auction's list (moved to the account), leaving the others", () => {
    const storage = { ...memoryStorage({ [shortlistKey("a1")]: '["p1"]', [shortlistKey("a2")]: '["p2"]' }), removeItem: vi.fn() };
    storage.removeItem.mockImplementation((k: string) => { storage.data.delete(k); });
    const store = createShortlistStore({ storage: () => storage });
    const listener = vi.fn();
    store.subscribe(listener);
    store.clear("a1");
    expect(store.get("a1")).toEqual([]);
    expect(store.get("a2")).toEqual(["p2"]);
    expect(listener).toHaveBeenCalledTimes(1);
    // Kept only in memory (storage blocked): cleared too.
    const blocked = createShortlistStore({ storage: () => null });
    blocked.toggle("a1", "p1");
    blocked.clear("a1");
    expect(blocked.get("a1")).toEqual([]);
  });

  it("works with no storage at all", () => {
    const store = createShortlistStore({ storage: () => null });
    store.toggle("a1", "p1");
    expect(store.get("a1")).toEqual(["p1"]);
  });

  it("tells subscribers about changes here and in other tabs", () => {
    let handler: ((e: { key: string | null }) => void) | null = null;
    const target = {
      addEventListener: (_: "storage", fn: (e: { key: string | null }) => void) => { handler = fn; },
      removeEventListener: () => { handler = null; },
    };
    const store = createShortlistStore({ storage: () => memoryStorage(), target: () => target });
    const listener = vi.fn();
    const off = store.subscribe(listener);
    store.toggle("a1", "p1");
    expect(listener).toHaveBeenCalledTimes(1);
    handler!({ key: shortlistKey("a1") });
    expect(listener).toHaveBeenCalledTimes(2);
    handler!({ key: "something-else" });
    expect(listener).toHaveBeenCalledTimes(2);
    off();
    expect(handler).toBeNull();
  });
});
