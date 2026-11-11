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

export function hasAuthCookie(cookie: string | null | undefined): boolean {
  return Boolean(cookie && AUTH_COOKIE.test(cookie));
}

export type MyClubStore = {
  subscribe(listener: () => void): () => void;
  getSnapshot(): MyClub | null;
  getServerSnapshot(): MyClub | null;
};

export function createMyClubStore(env: {
  /** The document's cookies, or null on the server. */
  cookie: () => string | null;
  /** The signed-in manager's club, or null (not a manager, no club, or the read failed). */
  load: () => Promise<MyClub | null>;
}): MyClubStore {
  const listeners = new Set<() => void>();
  let club: MyClub | null = null;
  let started = false;

  const start = () => {
    if (started) return;
    started = true;
    if (!hasAuthCookie(env.cookie())) return;
    env.load().then(
      (found) => {
        club = found;
        if (found) listeners.forEach((l) => l());
      },
      () => {
        /* nothing to highlight */
      },
    );
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      start();
      return () => listeners.delete(listener);
    },
    // Signed out since (the cookie is gone): nothing is "mine" any more.
    getSnapshot: () => (club && hasAuthCookie(env.cookie()) ? club : null),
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
