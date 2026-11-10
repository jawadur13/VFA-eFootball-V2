/**
 * The typed-confirmation rule used by ConfirmAction: with no phrase, confirming
 * is always allowed; otherwise the typed text must equal the phrase, ignoring
 * case and surrounding whitespace.
 */
export function phraseMatches(phrase: string | undefined, typed: string): boolean {
  if (!phrase || !phrase.trim()) return true;
  return typed.trim().toUpperCase() === phrase.trim().toUpperCase();
}
