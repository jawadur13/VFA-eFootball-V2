import { matchesText } from "@/lib/filter";
import type { ClubRow, LotRow, LotStatus, Snapshot } from "./snapshot";

/**
 * Pool search: the site's own matcher (`@/lib/filter`), so accents and case never
 * decide a match ("aguero" finds Agüero) but a missing letter does ("haland" is not Haaland).
 */
export const matchesPlayer = (name: string | null | undefined, query: string) => matchesText([name], query);

const closedAt = (l: LotRow) => (l.ends_at ? Date.parse(l.ends_at) : -Infinity);

/**
 * The players still to come, in the order they will come up. Mirrors
 * `auction__advance` (migration 0051): the admin's pick first (queued or unsold),
 * then queued players after the serial cursor in order, then wrapping round to the
 * lowest still queued. A forecast: the admin can pick out of order at any time.
 */
export function queueOrder(s: Snapshot): LotRow[] {
  const cursor = s.auction.serial_cursor ?? 0;
  const pick = s.auction.next_lot_id
    ? s.lots.find((l) => l.id === s.auction.next_lot_id && (l.status === "queued" || l.status === "unsold"))
    : undefined;
  const queued = s.lots.filter((l) => l.status === "queued" && l.id !== pick?.id).sort((a, b) => a.order_no - b.order_no);
  const after = queued.filter((l) => l.order_no > cursor);
  const before = queued.filter((l) => l.order_no <= cursor);
  return [...(pick ? [pick] : []), ...after, ...before];
}

/** The next few players to come up (a forecast, like queueOrder). */
export const nextUp = (s: Snapshot, count = 5): LotRow[] => queueOrder(s).slice(0, count);

/** For each player still to come: how many players come up before them (the one on sale counts). */
export function aheadOf(s: Snapshot): Map<string, number> {
  const live = s.lots.some((l) => l.id === s.auction.current_lot_id && l.status === "live") ? 1 : 0;
  return new Map(queueOrder(s).map((l, i) => [l.id, i + live]));
}

const REST_RANK: Partial<Record<LotStatus, number>> = { sold: 0, unsold: 0, kept: 1, withdrawn: 2 };

/**
 * The starred players (by player id) in auction order: the one on sale, then those still
 * to come in the order they come up, then the decided ones (latest first), kept, withdrawn.
 */
export function shortlistLots(s: Snapshot, playerIds: readonly string[]): LotRow[] {
  if (playerIds.length === 0) return [];
  const starred = new Set(playerIds);
  const mine = s.lots.filter((l) => starred.has(l.player_id));
  const live = mine.filter((l) => l.status === "live");
  const ids = new Set(mine.map((l) => l.id));
  const coming = queueOrder(s).filter((l) => ids.has(l.id));
  const comingIds = new Set(coming.map((l) => l.id));
  const rest = mine
    .filter((l) => l.status !== "live" && !comingIds.has(l.id))
    .sort((a, b) => (REST_RANK[a.status] ?? 3) - (REST_RANK[b.status] ?? 3) || closedAt(b) - closedAt(a)
      || (b.sale_seq ?? 0) - (a.sale_seq ?? 0) || a.order_no - b.order_no);
  return [...live, ...coming, ...rest];
}

/** The pool's outcome chips once the auction runs: null = All (kept and withdrawn too, labelled). */
export type StatusFilter = "sold" | "unsold";
export const inStatus = (l: LotRow, f: StatusFilter | null) => f === null || l.status === f;

/** One club's squad from the snapshot: kept players by keep rank, then those bought, in sale order. */
export function squadOf(s: Snapshot, teamId: string): LotRow[] {
  const kept = s.lots.filter((l) => l.status === "kept" && l.kept_team_id === teamId)
    .sort((a, b) => (a.keep_rank ?? 0) - (b.keep_rank ?? 0));
  const bought = s.lots.filter((l) => l.status === "sold" && l.sold_team_id === teamId)
    .sort((a, b) => (a.sale_seq ?? 0) - (b.sale_seq ?? 0) || a.order_no - b.order_no);
  return [...kept, ...bought];
}

/** The manager's own club first, the rest in their usual order. */
export function mineFirst(clubs: ClubRow[], mine: string | undefined): ClubRow[] {
  if (!mine) return clubs;
  const own = clubs.find((c) => c.team_id === mine);
  return own ? [own, ...clubs.filter((c) => c !== own)] : clubs;
}
