/**
 * A token budget for the digest (audit CHAT-3).
 *
 * The digest grows with the league: every match ever played is a line in it.
 * Without a ceiling a long enough history would quietly outgrow the model's
 * window, or the free tier's per-minute allowance, and every question would
 * start failing for a reason nobody had seen coming. Over budget, the oldest
 * seasons lose their match-by-match rows first. Their summaries (honours,
 * season-by-season totals, club records) are elsewhere in the digest and stay.
 */

/** Four characters to a token. A floor, as the digest's own comment explains. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export type SeasonRows = { season: number; rows: string[] };

export const DEFAULT_DIGEST_TOKEN_BUDGET = 200_000;

/** `CHAT_DIGEST_TOKEN_BUDGET`, or the default when unset or not a positive integer. */
export function digestTokenBudget(): number {
  const configured = Number(process.env.CHAT_DIGEST_TOKEN_BUDGET);
  return Number.isInteger(configured) && configured > 0
    ? configured
    : DEFAULT_DIGEST_TOKEN_BUDGET;
}

/**
 * Keep as many seasons' match rows as fit, newest first.
 *
 * `otherChars` is everything in the digest that is not these rows. The result
 * says which seasons were dropped so the digest can tell the model that the
 * absence is deliberate (an absence it has been told about is not invented).
 */
export function fitResultsToBudget(
  seasons: SeasonRows[],
  otherChars: number,
  budgetTokens: number,
): { lines: string[]; dropped: number[]; notice: string | null } {
  const ordered = [...seasons].sort((a, b) => a.season - b.season);
  const budgetChars = budgetTokens * 4 - otherChars;

  const sizes = ordered.map((s) => s.rows.reduce((sum, r) => sum + r.length + 1, 0));
  let total = sizes.reduce((a, b) => a + b, 0);

  let firstKept = 0;
  while (firstKept < ordered.length && total > budgetChars) {
    total -= sizes[firstKept];
    firstKept += 1;
  }

  const dropped = ordered.slice(0, firstKept).map((s) => s.season);
  const lines = ordered.slice(firstKept).flatMap((s) => s.rows);
  const notice =
    dropped.length === 0
      ? null
      : `Match-by-match results for Seasons ${dropped.join(", ")} are not listed here ` +
        "(left out to keep this reference within its size budget). Their champions, " +
        "totals and club records are in the other sections. Never invent a scoreline for them.";
  return { lines, dropped, notice };
}
