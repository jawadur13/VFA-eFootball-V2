"use client";

import { useSyncExternalStore } from "react";
import { createLangStore, type Lang } from "./lang";

export type { Lang } from "./lang";

export const langStore = createLangStore({
  storage: () => (typeof localStorage === "undefined" ? null : localStorage),
  target: () => (typeof window === "undefined" ? null : window),
});

/**
 * The visitor's language. Renders English on the server and during hydration,
 * then the remembered choice: `useSyncExternalStore` does the switch after
 * hydrating (never a hydration mismatch) and follows the `storage` event
 * across tabs. Returns `[lang, toggle]`.
 */
export function useLang(): [Lang, () => void] {
  const lang = useSyncExternalStore(langStore.subscribe, langStore.getSnapshot, langStore.getServerSnapshot);
  return [lang, langStore.toggle];
}
