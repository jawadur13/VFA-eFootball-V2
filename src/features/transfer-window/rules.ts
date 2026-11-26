/**
 * Season 09's pre-season transfer window (docs/transfer/rules.md). The page at
 * /transfer-window explains it; the deals themselves are kept by hand by
 * Tournament Management, not in the app. The numbers live here so the page's
 * examples and calculators cannot disagree with the rules they show.
 */

/** Closing time: Saturday 28 November 2026, 11:59 PM Bangladesh time. */
export const TRANSFER_DEADLINE = "2026-11-28T23:59:00+06:00";
export const TRANSFER_DEADLINE_TEXT = "Saturday 28 November 2026, 11:59 PM (Bangladesh time)";

/** A deal that would leave a club below this is cancelled. There is no maximum. */
export const MIN_SQUAD = 24;

/** Direct buy/sell: 15% of the transfer fee. */
export const DIRECT_FEE_RATE = 0.15;
/** Player swap: a fixed 8 TK. */
export const SWAP_FEE_TK = 8;

export type DealType = "direct" | "swap";

/** The management fee for a deal, in TK. A swap's fee is fixed; a direct deal's is 15% of the agreed fee. */
export function managementFee(type: DealType, transferFeeTk: number): number {
  if (type === "swap") return SWAP_FEE_TK;
  if (!Number.isFinite(transferFeeTk) || transferFeeTk <= 0) return 0;
  return round2(transferFeeTk * DIRECT_FEE_RATE);
}

/**
 * How the two clubs split the fee: they decide, Management does not. `share`
 * is the first club's percentage (0–100); the second pays the rest.
 */
export function splitFee(fee: number, share: number): [number, number] {
  const s = Math.min(100, Math.max(0, Number.isFinite(share) ? share : 50));
  const first = round2((fee * s) / 100);
  return [first, round2(fee - first)];
}

/** A club's squad after a deal, and whether the deal stands. */
export function squadAfter(size: number, out: number, incoming: number): { after: number; ok: boolean } {
  const after = size - out + incoming;
  return { after, ok: after >= MIN_SQUAD };
}

/** "6", "4.5", "1.25" — TK with no trailing zeros. */
export function tk(value: number): string {
  return `${Number(round2(value).toFixed(2))} TK`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
