import { describe, expect, it, vi } from "vitest";
import { createLangStore, DEFAULT_LANG, LANG_KEY, parseLang, resolveLang } from "./lang";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

type Fn = (e: { key: string | null }) => void;
function fakeTarget() {
  const fns = new Set<Fn>();
  return {
    addEventListener: (_: "storage", f: Fn) => void fns.add(f),
    removeEventListener: (_: "storage", f: Fn) => void fns.delete(f),
    emit: (key: string | null) => fns.forEach((f) => f({ key })),
    size: () => fns.size,
  };
}

describe("parseLang / resolveLang", () => {
  it("keeps the shared key the auction already uses", () => {
    expect(LANG_KEY).toBe("vfa-s9-lang");
    expect(DEFAULT_LANG).toBe("en");
  });
  it("accepts only en and bn", () => {
    expect(parseLang("bn")).toBe("bn");
    expect(parseLang("en")).toBe("en");
    expect(parseLang("fr")).toBeNull();
    expect(parseLang(null)).toBeNull();
    expect(parseLang("")).toBeNull();
  });
  it("a saved choice wins, then a Bangla browser, then English", () => {
    expect(resolveLang("en", "bn-BD")).toBe("en");
    expect(resolveLang("bn", "en-US")).toBe("bn");
    expect(resolveLang(null, "bn-BD")).toBe("bn");
    expect(resolveLang(null, "BN")).toBe("bn");
    expect(resolveLang(null, "en-US")).toBe("en");
    expect(resolveLang(null, undefined)).toBe("en");
  });
});

describe("createLangStore", () => {
  it("reads English when nothing is stored, and the stored choice otherwise", () => {
    expect(createLangStore({ storage: () => fakeStorage() }).getSnapshot()).toBe("en");
    expect(createLangStore({ storage: () => fakeStorage({ [LANG_KEY]: "bn" }) }).getSnapshot()).toBe("bn");
    expect(createLangStore({ storage: () => fakeStorage({ [LANG_KEY]: "zz" }) }).getSnapshot()).toBe("en");
  });
  it("the server snapshot is English", () => {
    expect(createLangStore({ storage: () => null }).getServerSnapshot()).toBe("en");
  });
  it("set writes the key and notifies", () => {
    const storage = fakeStorage();
    const store = createLangStore({ storage: () => storage });
    const l = vi.fn();
    store.subscribe(l);
    store.set("bn");
    expect(storage.data[LANG_KEY]).toBe("bn");
    expect(store.getSnapshot()).toBe("bn");
    expect(l).toHaveBeenCalledTimes(1);
  });
  it("toggle flips between the two", () => {
    const storage = fakeStorage();
    const store = createLangStore({ storage: () => storage });
    store.toggle();
    expect(store.getSnapshot()).toBe("bn");
    store.toggle();
    expect(store.getSnapshot()).toBe("en");
  });
  it("set(lang, false) holds in memory without writing the key", () => {
    const storage = fakeStorage();
    const store = createLangStore({ storage: () => storage });
    store.set("bn", false);
    expect(store.getSnapshot()).toBe("bn");
    expect(storage.data[LANG_KEY]).toBeUndefined();
  });
  it("still works, in memory, when storage is unavailable or throws", () => {
    const store = createLangStore({ storage: () => null });
    store.set("bn");
    expect(store.getSnapshot()).toBe("bn");
    const bad = createLangStore({
      storage: () => ({
        getItem: () => {
          throw new Error("blocked");
        },
        setItem: () => {
          throw new Error("blocked");
        },
      }),
    });
    expect(bad.getSnapshot()).toBe("en");
    bad.set("bn");
    expect(bad.getSnapshot()).toBe("bn");
  });
  it("another tab's storage event notifies; unrelated keys do not", () => {
    const storage = fakeStorage();
    const target = fakeTarget();
    const store = createLangStore({ storage: () => storage, target: () => target });
    const l = vi.fn();
    const off = store.subscribe(l);
    storage.data[LANG_KEY] = "bn";
    target.emit(LANG_KEY);
    expect(l).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).toBe("bn");
    target.emit("other");
    expect(l).toHaveBeenCalledTimes(1);
    target.emit(null);
    expect(l).toHaveBeenCalledTimes(2);
    off();
    expect(target.size()).toBe(0);
  });
});
