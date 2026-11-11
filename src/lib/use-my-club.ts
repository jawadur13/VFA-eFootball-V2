"use client";

import { useSyncExternalStore } from "react";
import { createMyClubStore, type MyClub } from "./my-club";

export type { MyClub } from "./my-club";

/**
 * The signed-in manager's club: the session's user, their manager row, then
 * the club that manager runs — the same reads `getManagerContext` makes on the
 * server, here through the browser client under the same RLS. The client
 * library is imported only when there is a session cookie to read.
 */
async function loadMyClub(): Promise<MyClub | null> {
  const { browserClient } = await import("./supabase-browser");
  const sb = browserClient();
  const { data } = await sb.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) return null;
  const { data: manager } = await sb.from("managers").select("id").eq("profile_id", uid).maybeSingle();
  if (!manager) return null;
  const { data: team } = await sb
    .from("teams")
    .select("id, slug")
    .eq("manager_id", manager.id)
    .maybeSingle();
  return team ? { id: team.id, slug: team.slug } : null;
}

const store = createMyClubStore({
  cookie: () => (typeof document === "undefined" ? null : document.cookie),
  load: loadMyClub,
  target: () => (typeof document === "undefined" ? null : document),
});

/**
 * The visitor's own club, or null. Null on the server and while hydrating
 * (`useSyncExternalStore`, as `use-lang.ts`), so nothing about it can cause a
 * hydration mismatch; anything drawn for it must not move the page.
 */
export function useMyClub(): MyClub | null {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}
