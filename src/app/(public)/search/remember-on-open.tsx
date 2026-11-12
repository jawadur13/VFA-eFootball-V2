"use client";

import { recentSearches } from "@/lib/use-recent-searches";

/**
 * Wraps the results: opening any of them (a hit or a "See all") remembers the
 * search on this device. Typing alone does not — "ag", "agu" and "agü" are not
 * searches anyone wants back.
 */
export function RememberOnOpen({ query, children }: { query: string; children: React.ReactNode }) {
  return (
    <div
      className="flex flex-col gap-8"
      onClick={(event) => {
        if ((event.target as Element).closest("a[href]")) recentSearches.add(query);
      }}
    >
      {children}
    </div>
  );
}
