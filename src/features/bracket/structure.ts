/*
  The Crown Cup's bracket (rulebook 4.6). Nothing in it is drawn: clubs are
  seeded by the previous season's Premier League table, and the seeds decide
  every tie. So the record is only the seeding, and this module is the rest.
*/

export type BracketClub = {
  id: string;
  name: string;
  slug: string;
  seed: number;
  /** Place in the table the seeding comes from; null for a club that was not in it. */
  finish: number | null;
};

export type BracketRecord = {
  competition: { name: string; slug: string; code: string };
  season: { number: number; name: string };
  seededBy: { season: string; table: string };
  /** In seed order. */
  clubs: BracketClub[];
};

export type RoundKey = "R1" | "QF" | "SF" | "F";
export type TieId =
  | "R1-1"
  | "R1-2"
  | "R1-3"
  | "QF1"
  | "QF2"
  | "QF3"
  | "QF4"
  | "SF1"
  | "SF2"
  | "Final";
/** A side of a tie: a seed that starts there, or the winner of an earlier tie. */
export type Entrant = { seed: number } | { winnerOf: TieId };
export type Tie = { id: TieId; round: RoundKey; home: Entrant; away: Entrant };

export const ROUNDS: readonly { key: RoundKey; name: string; tie: string }[] = [
  { key: "R1", name: "Round 1", tie: "Round 1" },
  { key: "QF", name: "Quarter-finals", tie: "Quarter-final" },
  { key: "SF", name: "Semi-finals", tie: "Semi-final" },
  { key: "F", name: "Final", tie: "Final" },
];

/** Seeds 1 to 5 start in the Quarter-finals. */
export const BYES = 5;

/*
  Rulebook 4.6.4, in its order. Up to the Quarter-finals the side written first
  is always the higher seed, so it is the home club (4.6.5). In the Semi-finals
  and the Final the higher seed depends on who gets there.
*/
export const TIES: readonly Tie[] = [
  { id: "R1-1", round: "R1", home: { seed: 6 }, away: { seed: 11 } },
  { id: "R1-2", round: "R1", home: { seed: 7 }, away: { seed: 10 } },
  { id: "R1-3", round: "R1", home: { seed: 8 }, away: { seed: 9 } },
  { id: "QF1", round: "QF", home: { seed: 1 }, away: { winnerOf: "R1-3" } },
  { id: "QF2", round: "QF", home: { seed: 2 }, away: { winnerOf: "R1-2" } },
  { id: "QF3", round: "QF", home: { seed: 3 }, away: { winnerOf: "R1-1" } },
  { id: "QF4", round: "QF", home: { seed: 4 }, away: { seed: 5 } },
  { id: "SF1", round: "SF", home: { winnerOf: "QF1" }, away: { winnerOf: "QF4" } },
  { id: "SF2", round: "SF", home: { winnerOf: "QF2" }, away: { winnerOf: "QF3" } },
  { id: "Final", round: "F", home: { winnerOf: "SF1" }, away: { winnerOf: "SF2" } },
];

export function tieById(id: TieId): Tie {
  const tie = TIES.find((t) => t.id === id);
  if (!tie) throw new Error(`no tie ${id}`);
  return tie;
}

/** Every seed that can still fill a side, in order. */
export function seedsOf(entrant: Entrant): number[] {
  if ("seed" in entrant) return [entrant.seed];
  const tie = tieById(entrant.winnerOf);
  return [...seedsOf(tie.home), ...seedsOf(tie.away)].sort((a, b) => a - b);
}

/** Where a tie's winner goes, and on which side. Null after the Final. */
export function nextOf(id: TieId): { tie: TieId; side: "home" | "away" } | null {
  for (const tie of TIES) {
    for (const side of ["home", "away"] as const) {
      const entrant = tie[side];
      if ("winnerOf" in entrant && entrant.winnerOf === id) return { tie: tie.id, side };
    }
  }
  return null;
}

/** A tie as a later round names it: by its seeds in Round 1 ("8 v 9"), by its number after that ("QF1"). */
export function feederLabel(id: TieId): string {
  const { home, away, round } = tieById(id);
  return round === "R1" && "seed" in home && "seed" in away ? `${home.seed} v ${away.seed}` : id;
}

export type PathStep = {
  tie: TieId;
  round: RoundKey;
  /** Seeds it can meet there: one when the opponent is already known. */
  opponents: number[];
  /** Home as the higher seed, away as the lower one, or either, depending on the opponent. */
  venue: "H" | "A" | "either";
};

/** A club's way to the Final: each tie it would play, and who can be waiting there. */
export function pathOf(seed: number): PathStep[] {
  const steps: PathStep[] = [];
  const starts = (e: Entrant) => "seed" in e && e.seed === seed;
  let tie: Tie | undefined = TIES.find((t) => starts(t.home) || starts(t.away));
  while (tie) {
    const opponents = seedsOf(seedsOf(tie.home).includes(seed) ? tie.away : tie.home);
    const venue = opponents.every((o) => o > seed)
      ? "H"
      : opponents.every((o) => o < seed)
        ? "A"
        : "either";
    steps.push({ tie: tie.id, round: tie.round, opponents, venue });
    const next = nextOf(tie.id);
    tie = next ? tieById(next.tie) : undefined;
  }
  return steps;
}

/** Places in the seeding table, down to the last one a club here holds, that belong to clubs no longer in it. */
export function skippedFinishes(record: BracketRecord): number[] {
  const held = record.clubs.flatMap((c) => c.finish ?? []);
  return Array.from({ length: Math.max(0, ...held) }, (_, i) => i + 1).filter((n) => !held.includes(n));
}

/** Clubs that were not in that table. */
export const newClubs = (record: BracketRecord) => record.clubs.filter((c) => c.finish === null);

/** "1st", "2nd", "3rd", "11th". */
export function ordinal(n: number): string {
  const teens = n % 100 >= 11 && n % 100 <= 13;
  return `${n}${teens ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
}
