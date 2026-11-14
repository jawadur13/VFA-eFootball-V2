/**
 * The Season 09 live auction rules, in integer tenths of a CR.
 * Mirrors public.auction_club_state / auction_place_bid (migrations 0050–0051);
 * the database is the authority, this is for showing numbers instantly.
 */
export const TOTAL = 1000;
export const RESERVE = 10;
export const MIN_SQUAD = 24;
export const MIN_GK = 2;
export const OPENING_BID = 10;

export type Position = "GK" | "DF" | "MF" | "FW";
export const keepCut = (n: number) => (n <= 0 ? 0 : n === 1 ? 60 : 180);

export type ClubInput = { kept: number; keptGk: number; purchases: { price: number; gk: boolean }[] };
export type ClubState = {
  start: number; spent: number; signed: number; gk: number;
  openSlots: number; gkNeeded: number; additional: number; maxBid: number;
};

export function clubState(i: ClubInput): ClubState {
  const start = TOTAL - keepCut(i.kept);
  const spent = i.purchases.reduce((sum, p) => sum + p.price, 0);
  const signed = i.kept + i.purchases.length;
  const gk = i.keptGk + i.purchases.filter((p) => p.gk).length;
  const openSlots = Math.max(0, MIN_SQUAD - signed);
  const additional = start - spent - RESERVE * openSlots;
  return {
    start, spent, signed, gk, openSlots,
    gkNeeded: Math.max(0, MIN_GK - gk),
    additional,
    maxBid: openSlots > 0 ? additional + RESERVE : additional,
  };
}

/** §2.2: outfield bids need a slot to spare beyond the goalkeepers still needed. */
export const outfieldAllowed = (s: ClubState) => s.openSlots > s.gkNeeded || s.gkNeeded === 0;

export type BidContext = {
  position: Position; amount: number; top: number | null; step: number; leading: boolean; live: boolean;
};
export type Refusal =
  | { code: "paused" } | { code: "leading" } | { code: "gkOnly" }
  | { code: "tooLow"; min: number } | { code: "aboveMax"; max: number };

export function bidRefusal(s: ClubState, b: BidContext): Refusal | null {
  if (!b.live) return { code: "paused" };
  if (b.leading) return { code: "leading" };
  if (b.position !== "GK" && !outfieldAllowed(s)) return { code: "gkOnly" };
  const min = b.top === null ? OPENING_BID : b.top + b.step;
  if (b.amount < min) return { code: "tooLow", min };
  if (b.amount > s.maxBid) return { code: "aboveMax", max: s.maxBid };
  return null;
}

export type BidOptions = { main: number; plus1: number; plus2: number; plus5: number };
/** D8: the main button adds the step; +1/+2/+5 add to the current bid (0 before any bid), never below 1.0. */
export function bidOptions(top: number | null, step: number): BidOptions {
  const base = top ?? 0;
  const at = (n: number) => Math.max(OPENING_BID, base + n);
  return { main: top === null ? OPENING_BID : top + step, plus1: at(10), plus2: at(20), plus5: at(50) };
}

/** The run of late bids that sends the clock back to T (migration 0055). */
export const LATE_BID_LIMIT = 5;

/**
 * The timer rule (owner decision, migration 0055), T = the player's timer:
 * more than T/2 left -> back to T; T/2 or less -> back to T/2; the 5th late bid
 * in a row -> back to T. Returns the new end and the new run of late bids.
 */
export function extendedEndsAt(endsAtMs: number, nowMs: number, timerSeconds: number, lateBids: number): { endsAt: number; lateBids: number } {
  const full = timerSeconds * 1000;
  const half = full / 2;
  if (endsAtMs - nowMs > half) return { endsAt: nowMs + full, lateBids: 0 };
  if (lateBids + 1 >= LATE_BID_LIMIT) return { endsAt: nowMs + full, lateBids: 0 };
  return { endsAt: nowMs + half, lateBids: lateBids + 1 };
}

export const formatCR = (tenths: number) => (tenths / 10).toFixed(1);
