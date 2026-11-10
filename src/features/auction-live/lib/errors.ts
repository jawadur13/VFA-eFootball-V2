import { digits, fill, L, type Lang } from "./i18n";

type Rule = [RegExp, (m: RegExpMatchArray, lang: Lang) => string];
const RULES: Rule[] = [
  [/^Time is up for this player\.$/, (_, l) => L[l].timeUp],
  [/^The auction is paused\.$/, (_, l) => L[l].paused],
  [/^That player is not up for sale\.$/, (_, l) => L[l].waiting],
  [/^Your club is not in this auction\.$/, (_, l) => L[l].notInAuction],
  [/^You are already the highest bidder\.$/, (_, l) => L[l].alreadyLeading],
  [/^The opening bid is 1\.0 CR\.$/, (_, l) => fill(L[l].nextValid, { amount: digits("1.0", l) })],
  [/^Bid at least ([\d.]+) CR\.$/, (m, l) => fill(L[l].nextValid, { amount: digits(m[1], l) })],
  [/^Your last slots are for goalkeepers\.$/, (_, l) => L[l].gkOnlySlots],
  [/^Above your max bid \(([\d.]+) CR\)\.$/, (m, l) => fill(L[l].aboveMax, { amount: digits(m[1], l) })],
];

/** A server refusal, in the manager's language; anything unexpected becomes one calm line. */
export function friendlyBidError(raw: string, lang: Lang): string {
  for (const [re, to] of RULES) {
    const m = raw.trim().match(re);
    if (m) return to(m, lang);
  }
  return L[lang].bidFailed;
}
