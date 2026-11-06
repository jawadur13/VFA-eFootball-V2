/**
 * The gameweeks a "next fixtures" list is drawn from: every gameweek up to and
 * including the one after the current one. Earlier rounds stay in so a
 * postponed or unplayed fixture there is not dropped; later rounds are left
 * out. Null when no gameweek is current, so the caller reads the whole season.
 */
export function fixtureWindow(
  gameweeks: Array<{ id: string; number: number }>,
  currentId: string | null,
): string[] | null {
  if (!currentId) return null;
  const ordered = [...gameweeks].sort((a, b) => a.number - b.number);
  const at = ordered.findIndex((g) => g.id === currentId);
  if (at === -1) return null;
  return ordered.slice(0, at + 2).map((g) => g.id);
}
