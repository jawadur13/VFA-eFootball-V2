"use client";

import { createContext, useContext } from "react";
import type { SuggestEntry } from "@/lib/site-search";

const SuggestIndex = createContext<readonly SuggestEntry[]>([]);

/**
 * The names the search box suggests from. Provided by the /search layout, which
 * does not re-render when the query changes, so the index is sent once per
 * visit rather than with every search.
 */
export function SuggestIndexProvider({
  index,
  children,
}: {
  index: readonly SuggestEntry[];
  children: React.ReactNode;
}) {
  return <SuggestIndex.Provider value={index}>{children}</SuggestIndex.Provider>;
}

export const useSuggestIndex = () => useContext(SuggestIndex);
