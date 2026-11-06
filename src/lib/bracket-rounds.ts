/**
 * The short name a round gets on a phone, where five full stage names do not
 * fit on one row. Anything unrecognised keeps its own name.
 */
export function shortRoundLabel(name: string): string {
  const n = name.toLowerCase();
  if (/round of 16|last 16|r16/.test(n)) return "R16";
  if (/round of 32|last 32|r32/.test(n)) return "R32";
  if (/quarter/.test(n)) return "QF";
  if (/semi/.test(n)) return "SF";
  if (/third|3rd/.test(n)) return "3rd";
  if (/final/.test(n)) return "F";
  return name;
}

/**
 * Which round to open on: the first one that still has a tie to play, else the
 * last (a finished bracket opens on its final).
 */
export function defaultRoundIndex(
  stages: { matches: { status: string }[] }[],
): number {
  const open = stages.findIndex((s) =>
    s.matches.some((m) => m.status !== "played"),
  );
  return open >= 0 ? open : Math.max(stages.length - 1, 0);
}
