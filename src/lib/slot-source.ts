import { TBD } from "./labels";

/**
 * Where an undecided club of a knockout match comes from.
 *
 * A cup is drawn up before anyone knows who plays in it, so a later match has
 * empty sides. The database already knows which earlier match fills each of
 * them (`next_match_id`, `next_slot`); this turns that into words, so the site
 * can say "Mystic Spyder / RAVENIX" or "Winner of QF1" instead of "TBD".
 */
export type SlotSource = {
  outcome: "winner" | "loser";
  /** The earlier match's name in its bracket: "QF1". */
  slot: string;
  /** Its two clubs, once both are known. */
  clubs: readonly [string, string] | null;
};

/** A match whose winner goes on to this one, as the query embeds it. */
export type Feeder = {
  bracket_slot: string | null;
  next_slot: string | null;
  home: { name: string } | null;
  away: { name: string } | null;
};

export type SidedSources = { homeFrom?: SlotSource | null; awayFrom?: SlotSource | null };

/** Only winners are wired in the database; the semi-final losers meet by rule (rulebook 7.1). */
const THIRD_PLACE = /third place/i;
const loserOf = (slot: string): SlotSource => ({ outcome: "loser", slot, clubs: null });

/**
 * The source of each side. For a leg, pass the tie's feeders: the tie is what
 * the winner advances to, and the second leg is played the other way about.
 */
export function slotSources({
  feeders,
  leg,
  roundLabel,
}: {
  feeders: readonly Feeder[];
  leg: number | null;
  roundLabel: string | null;
}): { home: SlotSource | null; away: SlotSource | null } {
  if (feeders.length === 0 && roundLabel && THIRD_PLACE.test(roundLabel)) {
    return { home: loserOf("SF1"), away: loserOf("SF2") };
  }

  const from = (side: "home" | "away"): SlotSource | null => {
    const feeder = feeders.find((f) => f.next_slot === side);
    if (!feeder?.bracket_slot) return null;
    return {
      outcome: "winner",
      slot: feeder.bracket_slot,
      clubs: feeder.home && feeder.away ? [feeder.home.name, feeder.away.name] : null,
    };
  };

  return leg === 2 ? { home: from("away"), away: from("home") } : { home: from("home"), away: from("away") };
}

/** The dictionary key of a source that is named by its match (`labels-i18n`). */
export function slotPattern(source: SlotSource): "Winner of {slot}" | "Loser of {slot}" {
  return source.outcome === "winner" ? "Winner of {slot}" : "Loser of {slot}";
}

/** A source in English: "Mystic Spyder / RAVENIX", or "Winner of QF1". */
export function slotText(source: SlotSource): string {
  return source.clubs ? source.clubs.join(" / ") : slotPattern(source).replace("{slot}", source.slot);
}

/** A side as plain text: the club, else where it comes from, else "TBD". */
export function sideLabel(name: string | null, source: SlotSource | null | undefined): string {
  return name ?? (source ? slotText(source) : TBD);
}

/** The clubs that can still arrive, so searching one of them finds the match. */
export function possibleClubs(match: SidedSources): string[] {
  return [match.homeFrom, match.awayFrom].flatMap((source) => source?.clubs ?? []);
}
