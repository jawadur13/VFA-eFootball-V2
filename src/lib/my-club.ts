/**
 * "My club": the club of the manager signed in on this device, so the public
 * pages can pick it out (standings rows, the auction's clubs table, match
 * cards) and offer "Jump to my club".
 *
 * Found in the browser, never on the server: the public pages are static and
 * stay that way. A visitor who has never signed in costs nothing — without a
 * Supabase auth cookie the client library is not even downloaded. Signed in,
 * it is two reads under the existing RLS (the manager row for this login, then
 * the club it runs), once per page load.
 *
 * Pure and injectable; `use-my-club.ts` binds it to the browser.
 */

export type MyClub = { id: string; slug: string | null };

/** Supabase's auth cookie: `sb-<project>-auth-token`, split into `.0`, `.1` when long. */
const AUTH_COOKIE = /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=/;
const AUTH_PART = /(?:^|;\s*)(sb-[^=;]+-auth-token)(?:\.(\d+))?=([^;]*)/g;

export function hasAuthCookie(cookie: string | null | undefined): boolean {
  return Boolean(cookie && AUTH_COOKIE.test(cookie));
}

function decodeBase64Url(v: string): string {
  const b64 = v.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/**
 * Who the auth cookie says is signed in: the session's user id, or the raw
 * cookie when it cannot be read (then any change at all counts as a new
 * login). Keyed on the user, not the token, so the hourly token refresh does
 * not make the highlight blink off and on. Null with no auth cookie.
 */
export function authKey(cookie: string | null | undefined): string | null {
  if (!cookie) return null;
  const parts: { name: string; n: number; value: string }[] = [];
  for (const m of cookie.matchAll(AUTH_PART)) parts.push({ name: m[1], n: m[2] ? Number(m[2]) : -1, value: m[3] });
  if (parts.length === 0) return null;
  parts.sort((x, y) => x.name.localeCompare(y.name) || x.n - y.n);
  const raw = parts.map((p) => p.value).join("");
  try {
    const text = raw.startsWith("base64-") ? decodeBase64Url(raw.slice(7)) : decodeURIComponent(raw);
    const session = JSON.parse(text) as { user?: { id?: unknown } } | null;
    const id = session?.user?.id;
    return typeof id === "string" && id ? `user:${id}` : raw;
  } catch {
    return raw;
  }
}

export type MyClubStore = {
  subscribe(listener: () => void): () => void;
  getSnapshot(): MyClub | null;
  getServerSnapshot(): MyClub | null;
};

/**
 * Keyed on who is signed in (`authKey`). Each subscribe (a component
 * mounting — every navigation), a return to the tab, and any read that sees a
 * different key checks again: a login loads that manager's club, a different
 * login drops the old club at once and loads the new one, and a sign-out
 * clears it. A lookup that finishes after the key has moved on is ignored.
 */
export function createMyClubStore(env: {
  /** The document's cookies, or null on the server. */
  cookie: () => string | null;
  /** The signed-in manager's club, or null (not a manager, no club, or the read failed). */
  load: () => Promise<MyClub | null>;
  /** Where to listen for a return to the tab (`visibilitychange`); none in tests. */
  target?: () => Pick<Document, "addEventListener" | "removeEventListener"> | null;
}): MyClubStore {
  const listeners = new Set<() => void>();
  /** The key the current club (or lookup) belongs to. */
  let key: string | null = null;
  let club: MyClub | null = null;
  let checkQueued = false;
  const emit = () => listeners.forEach((l) => l());

  const check = () => {
    const next = authKey(env.cookie());
    if (next === key) return;
    key = next;
    const had = club !== null;
    club = null;
    if (had) emit();
    if (next === null) return;
    env.load().then(
      (found) => {
        if (key !== next) return; // signed out or switched while it was loading
        club = found;
        if (found) emit();
      },
      () => {
        /* nothing to highlight */
      },
    );
  };
  const onVisible = () => check();

  return {
    subscribe(listener) {
      if (listeners.size === 0) env.target?.()?.addEventListener("visibilitychange", onVisible);
      listeners.add(listener);
      check();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) env.target?.()?.removeEventListener("visibilitychange", onVisible);
      };
    },
    getSnapshot: () => {
      if (authKey(env.cookie()) === key) return club;
      // The cookie moved on since the last check: nothing is "mine" until it is re-read.
      if (!checkQueued) {
        checkQueued = true;
        queueMicrotask(() => {
          checkQueued = false;
          check();
        });
      }
      return null;
    },
    getServerSnapshot: () => null,
  };
}

/** Whether a page that lists these clubs has the visitor's club among them. */
export function includesClub(clubs: readonly (string | null | undefined)[], mine: MyClub | null): boolean {
  return mine !== null && clubs.includes(mine.id);
}

/**
 * A toolbar row that can take "Jump to my club" without growing when it
 * arrives. Here, not beside the button: a constant exported from a client
 * module is a client reference, not a string, in a server component.
 */
export const MY_CLUB_SLOT = "min-h-8 pointer-coarse:min-h-11";
