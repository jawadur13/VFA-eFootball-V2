import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createAccountShortlistStore, FAILED_NOTE_MS, isMissingTable, ShortlistUnavailable, type ShortlistApi,
} from "./account-shortlist";

/** An in-memory account table, with switches to make calls fail. */
function fakeApi(init: Record<string, string[]> = {}) {
  const rows = new Map<string, Set<string>>(Object.entries(init).map(([k, v]) => [k, new Set(v)]));
  const k = (a: string, u: string) => `${u}:${a}`;
  const calls: string[] = [];
  const fail = { list: null as Error | null, add: null as Error | null, remove: null as Error | null };
  let uid: string | null = "u1";
  const api: ShortlistApi = {
    userId: async () => uid,
    async list(a, u) {
      calls.push(`list ${a}`);
      if (fail.list) throw fail.list;
      return [...(rows.get(k(a, u)) ?? [])];
    },
    async add(a, u, ids) {
      calls.push(`add ${a} ${ids.join(",")}`);
      if (fail.add) throw fail.add;
      const s = rows.get(k(a, u)) ?? new Set();
      ids.forEach((p) => s.add(p));
      rows.set(k(a, u), s);
    },
    async remove(a, u, p) {
      calls.push(`remove ${a} ${p}`);
      if (fail.remove) throw fail.remove;
      rows.get(k(a, u))?.delete(p);
    },
  };
  return { api, rows, calls, fail, setUser: (u: string | null) => { uid = u; } };
}

function fakeDevice(init: Record<string, string[]> = {}) {
  const lists = new Map(Object.entries(init));
  return {
    lists,
    get: (a: string) => lists.get(a) ?? [],
    clear: vi.fn((a: string) => { lists.delete(a); }),
  };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe("account shortlist store", () => {
  let clock = 0;
  beforeEach(() => { clock = 10_000; });
  afterEach(() => { vi.useRealTimers(); });

  function setup(opts: { account?: Record<string, string[]>; device?: Record<string, string[]> } = {}) {
    const f = fakeApi(opts.account);
    const device = fakeDevice(opts.device);
    let back: (() => void) | null = null;
    const store = createAccountShortlistStore({
      api: async () => f.api, device, now: () => clock,
      onReturn: (fn) => { back = fn; return () => { back = null; }; },
    });
    return { f, device, store, comeBack: () => back?.(), listening: () => back !== null };
  }

  it("is null until the account list has loaded, then that list", async () => {
    const { store } = setup({ account: { "u1:a1": ["p1", "p2"] } });
    store.watch("a1", "club1");
    expect(store.get("a1")).toBeNull();
    expect(store.status("a1").account).toBe(false);
    await settle();
    expect(store.get("a1")).toEqual(["p1", "p2"]);
    expect(store.status("a1")).toEqual({ account: true, failed: null });
  });

  it("returns the same array and status until something changes", async () => {
    const { store, comeBack } = setup({ account: { "u1:a1": ["p1"] } });
    store.watch("a1", "club1");
    await settle();
    const list = store.get("a1");
    const status = store.status("a1");
    clock += 5000;
    comeBack();
    await settle();
    expect(store.get("a1")).toBe(list);
    expect(store.status("a1")).toBe(status);
  });

  it("moves the device list into the account once, then clears the device", async () => {
    const { f, device, store } = setup({ account: { "u1:a1": ["p1"] }, device: { a1: ["p1", "p9"], a2: ["p5"] } });
    const off = store.watch("a1", "club1");
    await settle();
    expect(f.calls).toEqual(["add a1 p1,p9", "list a1"]);
    expect(store.get("a1")).toEqual(["p1", "p9"]);
    expect(device.clear).toHaveBeenCalledWith("a1");
    expect(device.lists.get("a2")).toEqual(["p5"]); // another auction's list is left alone
    off();
    // Watching again (another component, a remount) does not merge again.
    clock += 5000;
    store.watch("a1", "club1");
    await settle();
    expect(f.calls.filter((c) => c.startsWith("add"))).toHaveLength(1);
  });

  it("is idempotent: a second login on a fresh page finds nothing left to move", async () => {
    const one = setup({ device: { a1: ["p1"] } });
    one.store.watch("a1", "club1");
    await settle();
    // A new page: a new store, the same (now empty) device list and the same account.
    const again = createAccountShortlistStore({ api: async () => one.f.api, device: one.device });
    again.watch("a1", "club1");
    await settle();
    expect(one.f.calls.filter((c) => c.startsWith("add"))).toHaveLength(1);
    expect(again.get("a1")).toEqual(["p1"]);
  });

  it("keeps the device list when the move fails, and tries again later", async () => {
    const { f, device, store, comeBack } = setup({ device: { a1: ["p1"] } });
    f.fail.add = new Error("offline");
    store.watch("a1", "club1");
    await settle();
    expect(store.get("a1")).toBeNull(); // the caller keeps showing the device list
    expect(device.clear).not.toHaveBeenCalled();
    f.fail.add = null;
    comeBack();
    await settle();
    expect(store.get("a1")).toEqual(["p1"]);
    expect(device.clear).toHaveBeenCalledWith("a1");
  });

  it("toggles at once and saves in the background", async () => {
    const { f, store } = setup();
    store.watch("a1", "club1");
    await settle();
    store.toggle("a1", "p1");
    expect(store.get("a1")).toEqual(["p1"]);
    await settle();
    expect(f.rows.get("u1:a1")).toEqual(new Set(["p1"]));
    store.toggle("a1", "p1");
    expect(store.get("a1")).toEqual([]);
    await settle();
    expect(f.rows.get("u1:a1")).toEqual(new Set());
  });

  it("rolls the star back and names the player when a save fails, for a few seconds", async () => {
    const { f, store } = setup({ account: { "u1:a1": ["p1"] } });
    store.watch("a1", "club1");
    await settle();
    vi.useFakeTimers();
    f.fail.add = new Error("offline");
    store.toggle("a1", "p2");
    expect(store.get("a1")).toEqual(["p1", "p2"]);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get("a1")).toEqual(["p1"]);
    expect(store.status("a1")).toEqual({ account: true, failed: "p2" });
    await vi.advanceTimersByTimeAsync(FAILED_NOTE_MS);
    expect(store.status("a1").failed).toBeNull();
  });

  it("rolls a failed remove back too", async () => {
    const { f, store } = setup({ account: { "u1:a1": ["p1"] } });
    store.watch("a1", "club1");
    await settle();
    f.fail.remove = new Error("offline");
    store.toggle("a1", "p1");
    expect(store.get("a1")).toEqual([]);
    await settle();
    expect(store.get("a1")).toEqual(["p1"]);
    expect(store.status("a1").failed).toBe("p1");
  });

  it("clears the note on the next tap", async () => {
    const { f, store } = setup();
    store.watch("a1", "club1");
    await settle();
    f.fail.add = new Error("offline");
    store.toggle("a1", "p1");
    await settle();
    expect(store.status("a1").failed).toBe("p1");
    f.fail.add = null;
    store.toggle("a1", "p1");
    expect(store.status("a1").failed).toBeNull();
    await settle();
    expect(store.get("a1")).toEqual(["p1"]);
  });

  it("rolls back to what the account confirmed when quick taps both fail", async () => {
    const { f, store } = setup();
    store.watch("a1", "club1");
    await settle();
    f.fail.add = new Error("offline");
    f.fail.remove = new Error("offline");
    store.toggle("a1", "p1"); // on (fails)
    store.toggle("a1", "p1"); // off (fails)
    await settle();
    await settle();
    expect(store.get("a1")).toEqual([]); // never saved: off
  });

  it("saves quick taps in order: the last one wins", async () => {
    const { f, store } = setup();
    store.watch("a1", "club1");
    await settle();
    store.toggle("a1", "p1");
    store.toggle("a1", "p1");
    store.toggle("a1", "p1");
    await settle();
    await settle();
    expect(f.calls.filter((c) => !c.startsWith("list"))).toEqual(["add a1 p1", "remove a1 p1", "add a1 p1"]);
    expect(f.rows.get("u1:a1")).toEqual(new Set(["p1"]));
    expect(store.get("a1")).toEqual(["p1"]);
  });

  it("reads again on return to the tab, keeping taps still being saved", async () => {
    const { f, store, comeBack } = setup({ account: { "u1:a1": ["p1"] } });
    store.watch("a1", "club1");
    await settle();
    f.rows.get("u1:a1")!.add("p7"); // starred on another device
    clock += 5000;
    comeBack();
    await settle();
    expect(store.get("a1")).toEqual(["p1", "p7"]);
  });

  it("does not read twice for a focus and a visibilitychange together", async () => {
    const { f, store, comeBack } = setup();
    store.watch("a1", "club1");
    await settle();
    clock += 5000;
    comeBack();
    comeBack();
    await settle();
    comeBack();
    await settle();
    expect(f.calls.filter((c) => c.startsWith("list"))).toHaveLength(2);
  });

  it("listens for the return only while watched", async () => {
    const { store, listening } = setup();
    const a = store.watch("a1", "club1");
    const b = store.watch("a1", "club1");
    expect(listening()).toBe(true);
    a();
    a(); // a second call is harmless
    expect(listening()).toBe(true);
    b();
    expect(listening()).toBe(false);
  });

  it("stays on the device when the table is not there, and stops asking", async () => {
    const { f, store, comeBack } = setup();
    f.fail.list = new ShortlistUnavailable("relation does not exist");
    store.watch("a1", "club1");
    await settle();
    expect(store.get("a1")).toBeNull();
    clock += 5000;
    comeBack();
    await settle();
    expect(f.calls.filter((c) => c.startsWith("list"))).toHaveLength(1);
  });

  it("stays on the device when offline, and tries again on return", async () => {
    const { f, store, comeBack } = setup({ account: { "u1:a1": ["p1"] } });
    f.fail.list = new Error("offline");
    store.watch("a1", "club1");
    await settle();
    expect(store.get("a1")).toBeNull();
    f.fail.list = null;
    comeBack();
    await settle();
    expect(store.get("a1")).toEqual(["p1"]);
  });

  it("drops the last login's lists at once when someone else signs in", async () => {
    const { f, store } = setup({ account: { "u1:a1": ["p1"], "u2:a1": ["p2"] } });
    store.watch("a1", "club1");
    await settle();
    expect(store.get("a1")).toEqual(["p1"]);
    f.setUser("u2");
    store.watch("a1", "club2");
    expect(store.get("a1")).toBeNull();
    await settle();
    expect(store.get("a1")).toEqual(["p2"]);
  });

  it("stays on the device when the session is gone", async () => {
    const { f, store } = setup({ account: { "u1:a1": ["p1"] } });
    f.setUser(null);
    store.watch("a1", "club1");
    await settle();
    expect(store.get("a1")).toBeNull();
  });

  it("ignores a toggle before the list has loaded", () => {
    const { f, store } = setup();
    store.toggle("a1", "p1");
    expect(store.get("a1")).toBeNull();
    expect(f.calls).toEqual([]);
  });
});

describe("isMissingTable", () => {
  it("knows PostgREST's and Postgres' codes", () => {
    expect(isMissingTable("PGRST205")).toBe(true);
    expect(isMissingTable("42P01")).toBe(true);
    expect(isMissingTable("42501")).toBe(false);
    expect(isMissingTable(undefined)).toBe(false);
  });
});
