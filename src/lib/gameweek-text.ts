/**
 * "Gameweek 19", or "GW19 · Final week" when the Gameweek has a name of its own.
 * A name that only repeats the number ("Gameweek 19", "GW 19") adds nothing, so it
 * is dropped rather than shown as "GW19 · Gameweek 19".
 *
 * Pure, so the public pages, the match shape and the admin overview all word a
 * Gameweek the same way.
 */
export function gameweekText(number: number, name: string | null | undefined): string {
  const own = name?.trim();
  const repeats = own ? new RegExp(`^(gameweek|gw)\\s*${number}$`, "i").test(own) : true;
  return repeats ? `Gameweek ${number}` : `GW${number} · ${own}`;
}
