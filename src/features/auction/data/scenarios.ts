import type { KeepMode } from "../lib/auction";

export interface Scenario {
  id: "A" | "B" | "C" | "D" | "E" | "F";
  keep?: { mode: KeepMode; count: number };
  buys: { player: string; price: number }[];
  expect: { budget: number; additional: number; reserved: number; acquired: number; maxBid: number; spent: number };
}

/** Example players kept in the simulator. Direct-signing picks are placeholders: the pool comes from the two clubs not continuing. */
export const KEEP_EXAMPLES: Record<KeepMode, string[]> = {
  retain: ["Lamine Yamal", "Rafael Leão"],
  direct: ["#draft1", "#draft2"],
};
export const keptNames = (mode: KeepMode, count: number) => KEEP_EXAMPLES[mode].slice(0, count);

/*
  Scenario C note: the original brief listed 49 CR additional / 50 CR max bid
  after 20 + 15 + 10. By the brief's own formula (B − (P − 1)) the correct
  figures are 76 − 19 − 14 − 9 = 34 CR additional and 35 CR max bid.
  The tests in auction.test.ts lock every number here to the engine.
*/
export const SCENARIOS: Scenario[] = [
  {
    id: "A",
    buys: [{ player: "Lamine Yamal", price: 77 }],
    expect: { budget: 100, additional: 0, reserved: 23, acquired: 1, maxBid: 1, spent: 77 },
  },
  {
    id: "B",
    buys: [{ player: "Kevin De Bruyne", price: 27 }],
    expect: { budget: 100, additional: 50, reserved: 23, acquired: 1, maxBid: 51, spent: 27 },
  },
  {
    id: "C",
    buys: [
      { player: "Cole Palmer", price: 20 },
      { player: "Rúben Dias", price: 15 },
      { player: "Gianluigi Buffon", price: 10 },
    ],
    expect: { budget: 100, additional: 34, reserved: 21, acquired: 3, maxBid: 35, spent: 45 },
  },
  {
    id: "D",
    buys: [
      { player: "Robert Lewandowski", price: 30 },
      { player: "Virgil van Dijk", price: 25 },
      { player: "Declan Rice", price: 15 },
      { player: "Rafael Leão", price: 10 },
    ],
    expect: { budget: 100, additional: 0, reserved: 20, acquired: 4, maxBid: 1, spent: 80 },
  },
  {
    id: "E",
    keep: { mode: "retain", count: 1 },
    buys: [],
    expect: { budget: 94, additional: 71, reserved: 23, acquired: 1, maxBid: 72, spent: 0 },
  },
  {
    id: "F",
    keep: { mode: "direct", count: 2 },
    buys: [{ player: "Kevin De Bruyne", price: 30 }],
    expect: { budget: 82, additional: 31, reserved: 21, acquired: 3, maxBid: 32, spent: 30 },
  },
];
