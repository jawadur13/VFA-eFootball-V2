import { describe, expect, it, vi } from "vitest";
import { createMyClubStore, hasAuthCookie, includesClub } from "./my-club";

const COOKIE = "theme=dark; sb-abcd-auth-token=base64-xyz";

describe("hasAuthCookie", () => {
  it("finds the Supabase auth cookie, whole or split into chunks", () => {
    expect(hasAuthCookie(COOKIE)).toBe(true);
    expect(hasAuthCookie("sb-abcd-auth-token.0=aa; sb-abcd-auth-token.1=bb")).toBe(true);
  });
  it("is false for a visitor", () => {
    expect(hasAuthCookie("")).toBe(false);
    expect(hasAuthCookie(null)).toBe(false);
    expect(hasAuthCookie("vfa-s9-lang=bn; sb-abcd-auth-token-code-verifier=x")).toBe(false);
  });
});

describe("createMyClubStore", () => {
  it("never loads anything for a visitor", () => {
    const load = vi.fn();
    const store = createMyClubStore({ cookie: () => "", load });
    store.subscribe(() => {});
    expect(load).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toBe(null);
  });

  it("is empty on the server and until the club arrives, then tells its listeners once", async () => {
    let resolve!: (v: { id: string; slug: string }) => void;
    const load = vi.fn(() => new Promise<{ id: string; slug: string }>((r) => (resolve = r)));
    const store = createMyClubStore({ cookie: () => COOKIE, load });
    expect(store.getServerSnapshot()).toBe(null);
    const listener = vi.fn();
    store.subscribe(listener);
    store.subscribe(() => {});
    expect(load).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).toBe(null);
    resolve({ id: "t1", slug: "arsenal" });
    await Promise.resolve();
    await Promise.resolve();
    expect(listener).toHaveBeenCalledTimes(1);
    const first = store.getSnapshot();
    expect(first).toEqual({ id: "t1", slug: "arsenal" });
    // Stable between calls, as useSyncExternalStore requires.
    expect(store.getSnapshot()).toBe(first);
  });

  it("forgets the club once the visitor has signed out", async () => {
    let cookie = COOKIE;
    const store = createMyClubStore({ cookie: () => cookie, load: async () => ({ id: "t1", slug: null }) });
    store.subscribe(() => {});
    await Promise.resolve();
    await Promise.resolve();
    expect(store.getSnapshot()?.id).toBe("t1");
    cookie = "";
    expect(store.getSnapshot()).toBe(null);
  });

  it("swallows a failed read: nothing is highlighted", async () => {
    const store = createMyClubStore({ cookie: () => COOKIE, load: () => Promise.reject(new Error("x")) });
    store.subscribe(() => {});
    await Promise.resolve();
    expect(store.getSnapshot()).toBe(null);
  });
});

describe("includesClub", () => {
  it("only for a signed-in manager whose club is listed", () => {
    expect(includesClub(["a", "b"], { id: "b", slug: null })).toBe(true);
    expect(includesClub(["a"], { id: "b", slug: null })).toBe(false);
    expect(includesClub(["a"], null)).toBe(false);
  });
});
