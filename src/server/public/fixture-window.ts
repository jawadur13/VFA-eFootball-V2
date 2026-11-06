/**
 * The gameweeks a "next fixtures" list is drawn from: the current one and the
 * one after it. Null when no gameweek is current, so the caller reads the
 * whole season instead.
 */
export function fixtureWindow(
  gameweeks: Array<{ id: string; number: number }>,
  currentId: string | null,
): string[] | null {
  if (!currentId) return null;
  const ordered = [...gameweeks].sort((a, b) => a.number - b.number);
  const at = ordered.findIndex((g) => g.id === currentId);
  if (at === -1) return null;
  return ordered.slice(at, at + 2).map((g) => g.id);
}
