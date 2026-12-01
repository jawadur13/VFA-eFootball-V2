import "server-only";

import season09Vcl from "./data/season-09-vcl.json";
import type { PublicDraw } from "./public";

/*
  The record of a draw, as the script that made it wrote it down (Season 09 VCL:
  docs/vcl-season-09-draw.md). It holds how the draw was balanced behind the
  scenes: pots, tickets and the bowl for every pick. None of that is shown, so
  this module is server-only and the page hands the browser a PublicDraw, which
  carries only the clubs and the result.
*/

export type PotNo = 1 | 2 | 3;
export type Venue = "H" | "A";
export type TicketKey = "standard" | "b1home" | "b1away" | "b2home" | "b2away";

export type DrawClub = {
  id: string;
  name: string;
  slug: string;
  seed: number;
  /** Place in the previous season's VPL; null for a club that was not in it. */
  seasonEightFinish: number | null;
  pot: PotNo;
};

export type Slot = { pot: PotNo; venue: Venue };

/** One opponent slot of the drawn club: filled earlier, or drawn now. */
export type DrawPick =
  | { slot: number; pot: PotNo; venue: Venue; prefilled: string }
  | {
      slot: number;
      pot: PotNo;
      venue: Venue;
      /** Every club the basic rules allowed. */
      eligible: string[];
      /** Those that still left a complete draw possible: the ones in the bowl. */
      options: string[];
      picked: string;
    };

export type DrawRecord = {
  competition: { name: string; slug: string; code: string };
  season: { number: number; name: string };
  stage: string;
  title: string;
  drawnAt: string;
  seed: string;
  seeding: string;
  clubs: DrawClub[];
  pots: Record<"1" | "2" | "3", string[]>;
  ticketTypes: Record<TicketKey, { label: string; note: string }>;
  tickets: Record<string, TicketKey>;
  slots: Record<string, Slot[]>;
  ticketDraws: { pot: 1 | 2; club: string; ticket: TicketKey; remainingBefore: TicketKey[] }[];
  clubDraws: { pot: PotNo; club: string; ballsBefore: string[]; picks: DrawPick[] }[];
  fixtures: { home: string; away: string }[];
};

/** Every recorded draw. JSON widens its literals, so record.test.ts checks the shape and the rules. */
export const DRAWS: readonly DrawRecord[] = [season09Vcl as unknown as DrawRecord];

export function findDraw(seasonNumber: number, slug: string): DrawRecord | null {
  return (
    DRAWS.find((d) => d.season.number === seasonNumber && d.competition.slug === slug) ?? null
  );
}

export function isPrefilled(pick: DrawPick): pick is Extract<DrawPick, { prefilled: string }> {
  return "prefilled" in pick;
}

export function potClubs(record: DrawRecord, pot: PotNo): string[] {
  return record.pots[String(pot) as "1" | "2" | "3"];
}

/** A club's six fixtures with the pot of each opponent. */
export function clubFixtures(record: DrawRecord, clubId: string) {
  const potOf = new Map(record.clubs.map((c) => [c.id, c.pot]));
  return record.fixtures
    .filter((f) => f.home === clubId || f.away === clubId)
    .map((f) => {
      const home = f.home === clubId;
      const opponent = home ? f.away : f.home;
      return { opponent, venue: (home ? "H" : "A") as Venue, pot: potOf.get(opponent) as PotNo };
    });
}

/** FNV-1a, to seed the replay's order from the draw's seed. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small, fixed sequence of numbers in [0, 1) from a seed. */
function sequence(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], next: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * What the page may show: the clubs, the result, and an order to reveal it in.
 *
 * The draw itself went pot by pot, strongest first, which a replay in that order
 * would give away. The replay instead brings the balls out in a random order,
 * fixed by the draw's seed so every visit plays the same, and reveals each
 * ball's opponents in a random order too. The fixtures are exactly the draw's.
 */
export function toPublicDraw(record: DrawRecord): PublicDraw {
  const next = sequence(hash(`${record.seed}:reveal`));
  const clubs = [...record.clubs]
    .map((c) => ({ id: c.id, name: c.name, slug: c.slug }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const revealed = new Set<string>();
  const pair = (x: string, y: string) => [x, y].sort().join("|");
  const reveal = shuffled(
    clubs.map((c) => c.id),
    next,
  ).map((club) => {
    const opponents = record.fixtures
      .filter((f) => (f.home === club || f.away === club) && !revealed.has(pair(f.home, f.away)))
      .map((f) => (f.home === club ? f.away : f.home));
    for (const o of opponents) revealed.add(pair(club, o));
    return { club, opponents: shuffled(opponents, next) };
  });
  const name = new Map(clubs.map((c) => [c.id, c.name]));
  const fixtures = [...record.fixtures].sort(
    (a, b) =>
      (name.get(a.home) ?? "").localeCompare(name.get(b.home) ?? "") ||
      (name.get(a.away) ?? "").localeCompare(name.get(b.away) ?? ""),
  );
  return {
    title: record.title,
    stage: record.stage,
    competition: record.competition,
    season: record.season,
    drawnAt: record.drawnAt,
    clubs,
    fixtures,
    reveal,
  };
}
