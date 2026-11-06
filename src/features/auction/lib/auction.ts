/**
 * VFA Season 09 auction budget rules — pure, framework-free, testable.
 *
 * A squad must have AT LEAST 24 players. There is no maximum.
 *
 * Before the auction a club may keep up to 2 players:
 *   - existing clubs by RETENTION, new clubs (Vortex FC, Ravenix) by DIRECT SIGNING
 *   - 1st kept player costs 6 CR, 2nd costs 12 CR (18 CR for both)
 *   - kept players count toward the 24 and leave the auction pool
 *   → starting budget 100 / 94 / 82 CR
 *
 *   B = remaining additional auction budget
 *   S = slots still needed to reach 24 (the protected reserve is always S × 1 CR)
 *   P = winning purchase price
 *
 * While S > 0:  Maximum bid = B + 1,  new B = B − (P − 1),  S − 1
 * Once S = 0:   nothing is reserved, Maximum bid = B, new B = B − P
 */

export const TOTAL_BUDGET = 100;
export const MIN_SQUAD = 24;
export const SLOT_ALLOCATION = 1;
export const RESERVED_BUDGET = MIN_SQUAD * SLOT_ALLOCATION; // 24
export const AUCTION_BUDGET = TOTAL_BUDGET - RESERVED_BUDGET; // 76

/** Cost of the 1st and 2nd retained / directly signed player. */
export const KEEP_CUTS = [6, 12] as const;
export const MAX_KEPT = KEEP_CUTS.length;

export type KeepMode = "retain" | "direct";

export const keepCut = (count: number) => KEEP_CUTS.slice(0, count).reduce<number>((a, b) => a + b, 0);
export const startingBudget = (count: number) => TOTAL_BUDGET - keepCut(count);

export interface Kept {
  player: string;
  cut: number;
}

export interface Purchase {
  id: number;
  player: string;
  price: number;
  fromAdditional: number;
  fromReserve: number;
  additionalAfter: number;
  maxBidAfter: number;
}

export interface TeamState {
  /** budget the club starts the auction with (100 / 94 / 82) */
  budget: number;
  /** players kept before the auction (retention or direct signing) */
  kept: Kept[];
  /** B — remaining additional auction budget */
  additional: number;
  /** players in the squad so far, kept ones included (can exceed 24) */
  signed: number;
  /** auction purchases */
  history: Purchase[];
}

export function initialState(keptPlayers: string[] = []): TeamState {
  if (keptPlayers.length > MAX_KEPT) throw new Error(`At most ${MAX_KEPT} players can be kept`);
  const count = keptPlayers.length;
  const budget = startingBudget(count);
  return {
    budget,
    kept: keptPlayers.map((player, i) => ({ player, cut: KEEP_CUTS[i] })),
    additional: budget - Math.max(0, MIN_SQUAD - count) * SLOT_ALLOCATION,
    signed: count,
    history: [],
  };
}

/** S — slots still needed to reach the 24-player minimum. */
export const openSlots = (s: TeamState) => Math.max(0, MIN_SQUAD - s.signed);
export const reserved = (s: TeamState) => openSlots(s) * SLOT_ALLOCATION;
export const acquired = (s: TeamState) => s.signed;
export const minimumReached = (s: TeamState) => openSlots(s) === 0;
export const remainingTotal = (s: TeamState) => s.additional + reserved(s);
/** CR spent in the auction itself (retention cuts excluded). */
export const totalSpent = (s: TeamState) => s.budget - remainingTotal(s);
/** CR taken by retention / direct signing. */
export const keptCost = (s: TeamState) => TOTAL_BUDGET - s.budget;

/** B + 1 below 24 players; B (everything left) from 24 onward. */
export const maxBid = (s: TeamState) => (openSlots(s) > 0 ? s.additional + SLOT_ALLOCATION : s.additional);

export type BidError =
  | { code: "noPlayer" }
  | { code: "noBudget" }
  | { code: "notWhole" }
  | { code: "belowMin" }
  | { code: "aboveMax"; max: number };

export function validateBid(s: TeamState, price: number, player = "x"): BidError | null {
  if (maxBid(s) < SLOT_ALLOCATION) return { code: "noBudget" };
  if (!player.trim()) return { code: "noPlayer" };
  if (!Number.isFinite(price) || !Number.isInteger(price)) return { code: "notWhole" };
  if (price < SLOT_ALLOCATION) return { code: "belowMin" };
  const max = maxBid(s);
  if (price > max) return { code: "aboveMax", max };
  return null;
}

export function purchase(s: TeamState, player: string, price: number): TeamState {
  const err = validateBid(s, price, player);
  if (err) throw new Error(`Invalid purchase: ${err.code}`);
  const fromReserve = openSlots(s) > 0 ? SLOT_ALLOCATION : 0;
  const fromAdditional = price - fromReserve;
  const next: TeamState = { ...s, additional: s.additional - fromAdditional, signed: s.signed + 1, history: [] };
  return {
    ...next,
    history: [
      ...s.history,
      {
        id: s.history.length + 1,
        player: player.trim(),
        price,
        fromAdditional,
        fromReserve,
        additionalAfter: next.additional,
        maxBidAfter: maxBid(next),
      },
    ],
  };
}

/** What the team would look like after this bid wins — null if the bid is invalid. */
export function preview(s: TeamState, price: number) {
  if (validateBid(s, price)) return null;
  const n = purchase(s, "preview", price);
  return { additional: n.additional, slots: openSlots(n), maxBid: maxBid(n), fromReserve: openSlots(s) > 0 ? 1 : 0 };
}

export function replay(buys: { player: string; price: number }[], from = initialState()) {
  return buys.reduce((st, b) => purchase(st, b.player, b.price), from);
}
