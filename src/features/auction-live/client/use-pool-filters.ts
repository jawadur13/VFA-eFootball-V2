"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { filterMemory } from "@/lib/use-filter-memory";
import { NO_POOL_FILTERS, poolFiltersId, readPoolFilters, writePoolFilters, type PoolFilters } from "../lib/pool-filters";

/**
 * The pool's chips (outcome, category, position) for one auction, remembered on
 * this device (never the search text). None on the server and while hydrating
 * (`useSyncExternalStore`), then the saved ones, cleaned of anything that no
 * longer applies (`readPoolFilters`). Setting a chip saves it.
 */
export function usePoolFilters(
  auctionId: string,
  ctx: { categories: readonly string[]; statusAllowed: boolean },
): [PoolFilters, (change: Partial<PoolFilters>) => void, () => void] {
  const id = poolFiltersId(auctionId);
  const raw = useSyncExternalStore(
    filterMemory.subscribe,
    () => filterMemory.read(id),
    () => "",
  );
  const cats = ctx.categories.join(",");
  const filters = useMemo(
    () => (raw ? readPoolFilters(raw, { categories: cats.split(","), statusAllowed: ctx.statusAllowed }) : NO_POOL_FILTERS),
    [raw, cats, ctx.statusAllowed],
  );
  const set = useCallback(
    (change: Partial<PoolFilters>) => filterMemory.save(id, writePoolFilters({ ...filters, ...change })),
    [id, filters],
  );
  const reset = useCallback(() => filterMemory.clear(id), [id]);
  return [filters, set, reset];
}
