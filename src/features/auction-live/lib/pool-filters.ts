/**
 * The pool's remembered chips (outcome, category, position), per auction, on
 * this device. Never the search text: a name typed last time is not a filter
 * anyone expects to come back.
 *
 * Saved as a small query string ("pos=GK&cat=<id>&status=sold"). Read back
 * through `readPoolFilters`, which drops anything that no longer applies — a
 * category the admin has since deleted, an outcome chip before the auction has
 * started — so a stale value can never leave the visitor looking at an empty
 * list with no idea why.
 *
 * Pure; `client/use-pool-filters.ts` keeps it in the shared filter memory.
 */
import type { Position } from "./engine";
import type { StatusFilter } from "./pool";

/** The memory id (src/lib/filter-memory.ts) for one auction's pool. */
export const poolFiltersId = (auctionId: string) => `auction-pool:${auctionId}`;

export type PoolFilters = { pos: Position | null; cat: string | null; status: StatusFilter | null };
export const NO_POOL_FILTERS: PoolFilters = Object.freeze({ pos: null, cat: null, status: null });

const POSITIONS: readonly string[] = ["GK", "DF", "MF", "FW"];
const STATUSES: readonly string[] = ["sold", "unsold"];

export function writePoolFilters(f: PoolFilters): string {
  const out = new URLSearchParams();
  if (f.pos) out.set("pos", f.pos);
  if (f.cat) out.set("cat", f.cat);
  if (f.status) out.set("status", f.status);
  return out.toString();
}

export function readPoolFilters(
  raw: string | null | undefined,
  ctx: { categories: readonly string[]; statusAllowed: boolean },
): PoolFilters {
  if (!raw) return NO_POOL_FILTERS;
  const p = new URLSearchParams(raw);
  const pos = p.get("pos");
  const cat = p.get("cat");
  const status = p.get("status");
  return {
    pos: pos && POSITIONS.includes(pos) ? (pos as Position) : null,
    cat: cat && ctx.categories.includes(cat) ? cat : null,
    status: ctx.statusAllowed && status && STATUSES.includes(status) ? (status as StatusFilter) : null,
  };
}

export const anyPoolFilter = (f: PoolFilters) => f.pos !== null || f.cat !== null || f.status !== null;
