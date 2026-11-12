import { describe, expect, it, vi } from "vitest";
import { authKey, createMyClubStore, hasAuthCookie, includesClub } from "./my-club";

const COOKIE = "theme=dark; sb-abcd-auth-token=base64-xyz";
/** A cookie as @supabase/ssr writes it: `base64-` + base64url(JSON session). */
const sessionCookie = (uid: string, token = "t1") =>
  "sb-abcd-auth-token=base64-" +
  Buffer.from(JSON.stringify({ access_token: token, user: { id: uid } })).toString("base64url");
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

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

describe("authKey", () => {
  it("is the session's user, whole or in chunks, and survives a token refresh", () => {
    expect(authKey(sessionCookie("u1", "t1"))).toBe("user:u1");
    expect(authKey(sessionCookie("u1", "t2"))).toBe("user:u1");
    const whole = sessionCookie("u2").split("=")[1];
    const chunked = `sb-abcd-auth-token.1=${whole.slice(20)}; sb-abcd-auth-token.0=${whole.slice(0, 20)}`;
    expect(authKey(chunked)).toBe("user:u2");
  });
  it("falls back to the raw cookie, and is null with none", () => {
    expect(authKey(COOKIE)).toBe("base64-xyz");
    expect(authKey("theme=dark")).toBe(null);
    expect(authKey(null)).toBe(null);
  });
});

describe("createMyClubStore follows the login", () => {
  it("a visitor who then signs in gets their club looked up", async () => {
    let cookie = "";
    const load = vi.fn(async () => ({ id: "t1", slug: null }));
    const store = createMyClubStore({ cookie: () => cookie, load });
    const listener = vi.fn();
    store.subscribe(listener);
    expect(load).not.toHaveBeenCalled();
    cookie = sessionCookie("u1");
    // the next read notices, and so does the next mount (navigation)
    expect(store.getSnapshot()).toBe(null);
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).toEqual({ id: "t1", slug: null });
    expect(listener).toHaveBeenCalled();
  });

  it("a different login drops the old club at once and loads the new one", async () => {
    let cookie = sessionCookie("u1");
    const clubs: Record<string, { id: string; slug: null }> = { u1: { id: "t1", slug: null }, u2: { id: "t2", slug: null } };
    let who = "u1";
    const load = vi.fn(async () => clubs[who]);
    const store = createMyClubStore({ cookie: () => cookie, load });
    store.subscribe(() => {});
    await flush();
    expect(store.getSnapshot()?.id).toBe("t1");
    who = "u2";
    cookie = sessionCookie("u2");
    expect(store.getSnapshot()).toBe(null);
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot()?.id).toBe("t2");
  });

  it("a token refresh for the same manager does not reload or blink", async () => {
    let cookie = sessionCookie("u1", "a");
    const load = vi.fn(async () => ({ id: "t1", slug: null }));
    const store = createMyClubStore({ cookie: () => cookie, load });
    store.subscribe(() => {});
    await flush();
    cookie = sessionCookie("u1", "b");
    expect(store.getSnapshot()?.id).toBe("t1");
    store.subscribe(() => {});
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("signing out clears the club and tells listeners", async () => {
    let cookie = sessionCookie("u1");
    const store = createMyClubStore({ cookie: () => cookie, load: async () => ({ id: "t1", slug: null }) });
    const listener = vi.fn();
    store.subscribe(listener);
    await flush();
    listener.mockClear();
    cookie = "";
    expect(store.getSnapshot()).toBe(null);
    await flush();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).toBe(null);
  });

  it("ignores a lookup that finishes after the login changed", async () => {
    let cookie = sessionCookie("u1");
    let resolve!: (v: { id: string; slug: null }) => void;
    const store = createMyClubStore({ cookie: () => cookie, load: () => new Promise((r) => (resolve = r)) });
    store.subscribe(() => {});
    cookie = "";
    store.subscribe(() => {});
    resolve({ id: "t1", slug: null });
    await flush();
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
