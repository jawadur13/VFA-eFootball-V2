import season09Vcl from "./data/season-09-vcl.json";

/*
  The record of a draw, as the script that made it wrote it down (Season 09 VCL:
  docs/vcl-season-09-draw.md). The page never draws anything;
  it replays this record step by step, so what a visitor watches is exactly what
  happened, in the order it happened.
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

export const POTS: readonly PotNo[] = [1, 2, 3];

export function potClubs(record: DrawRecord, pot: PotNo): string[] {
  return record.pots[String(pot) as "1" | "2" | "3"];
}

/** A club's six fixtures, ordered as its ticket lists them. */
export function clubFixtures(record: DrawRecord, clubId: string) {
  const potOf = new Map(record.clubs.map((c) => [c.id, c.pot]));
  return record.fixtures
    .filter((f) => f.home === clubId || f.away === clubId)
    .map((f) => {
      const home = f.home === clubId;
      const opponent = home ? f.away : f.home;
      return { opponent, venue: (home ? "H" : "A") as Venue, pot: potOf.get(opponent) as PotNo };
    })
    .sort((a, b) => a.pot - b.pot || (a.venue === b.venue ? 0 : a.venue === "H" ? -1 : 1));
}
