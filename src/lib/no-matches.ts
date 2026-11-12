import type { Lang } from "./lang";
import { tr } from "./labels-i18n";

/**
 * The words of the one "no matches" message every search box shows (U2 m).
 *
 * Pure, so the wording is tested once and every list says the same thing in
 * both languages. The Bangla lives in `labels-i18n.ts` with the rest.
 */

/** What a list holds. Leave it out for a search across mixed things. */
export type NoMatchNoun =
  | "players"
  | "clubs"
  | "managers"
  | "articles"
  | "matches"
  | "admins"
  | "rules";

/** The English templates; `tr` turns them into Bangla. */
export const NO_MATCH_TITLES: Record<NoMatchNoun | "any", string> = {
  any: "Nothing matches “{q}”.",
  players: "No players match “{q}”.",
  clubs: "No clubs match “{q}”.",
  managers: "No managers match “{q}”.",
  articles: "No articles match “{q}”.",
  // "No matches match" is not English.
  matches: "No matches found for “{q}”.",
  admins: "No admins match “{q}”.",
  rules: "No rules match “{q}”.",
};

export const NO_MATCH_HINT = "Try fewer letters or check spelling.";
export const NO_MATCH_FILTERED = "Other filters are still on.";
export const NO_MATCH_CLEAR = "Clear search";

const MAX_SHOWN = 60;

/**
 * The query as the message repeats it: spacing tidied, and a pasted paragraph
 * cut short so the message does not become the paragraph.
 */
export function shownQuery(query: string): string {
  const tidy = query.replace(/\s+/g, " ").trim();
  return tidy.length > MAX_SHOWN ? `${tidy.slice(0, MAX_SHOWN)}…` : tidy;
}

export function noMatchesCopy({
  noun,
  query,
  lang,
  filtered = false,
}: {
  noun?: NoMatchNoun;
  query: string;
  lang: Lang;
  /** Other filters (club, position…) are on as well; Clear leaves them. */
  filtered?: boolean;
}): { title: string; hint: string; clear: string } {
  const title = tr(NO_MATCH_TITLES[noun ?? "any"], lang, { q: shownQuery(query) });
  const hint = filtered
    ? `${tr(NO_MATCH_HINT, lang)} ${tr(NO_MATCH_FILTERED, lang)}`
    : tr(NO_MATCH_HINT, lang);
  return { title, hint, clear: tr(NO_MATCH_CLEAR, lang) };
}
