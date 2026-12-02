import season09Vcc from "./data/season-09-vcc.json";
import type { BracketRecord } from "./structure";

/*
  Every seeded bracket the site explains. Unlike the Champions League draw
  (src/features/draw), there is nothing to keep back here: the rulebook itself
  publishes the seeding and the bracket (4.6).
*/
export const BRACKETS: readonly BracketRecord[] = [season09Vcc];

export const bracketHref = (slug: string) => `/competitions/${slug}/bracket`;

export function findBracket(seasonNumber: number, slug: string): BracketRecord | null {
  return BRACKETS.find((b) => b.season.number === seasonNumber && b.competition.slug === slug) ?? null;
}
