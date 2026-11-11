"use client";

import { useSyncExternalStore, type FormEvent } from "react";
import { createRecentStore } from "./site-search";

export const recentSearches = createRecentStore({
  storage: () => (typeof localStorage === "undefined" ? null : localStorage),
  target: () => (typeof window === "undefined" ? null : window),
});

/**
 * This device's recent searches, newest first. Empty on the server and while
 * hydrating, then the saved list (`useSyncExternalStore`, like `use-lang.ts`),
 * so it never causes a hydration mismatch. Follows other tabs too.
 */
export function useRecentSearches(): readonly string[] {
  return useSyncExternalStore(
    recentSearches.subscribe,
    recentSearches.getSnapshot,
    recentSearches.getServerSnapshot,
  );
}

/** A plain `<form action="/search">` (the header's, the menu's): remember its query as it submits. */
export function rememberSubmittedSearch(event: FormEvent<HTMLFormElement>) {
  const q = new FormData(event.currentTarget).get("q");
  if (typeof q === "string") recentSearches.add(q);
}
