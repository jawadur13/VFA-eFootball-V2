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
 * The bracket's columns: one per round, in order. Most cups keep every round in
 * one stage, so a stage with two rounds or more is split by round and each
 * column takes the round's name; any other stage is one column under its own.
 * Within a column the matches keep the order they came in.
 */
export function bracketColumns<
  M extends { stageId: string | null; roundNumber: number | null; roundLabel: string | null },
>(stages: readonly { id: string; name: string }[], matches: readonly M[]): { name: string; matches: M[] }[] {
  return stages.flatMap((stage) => {
    const own = matches.filter((m) => m.stageId === stage.id);
    const numbers = [...new Set(own.map((m) => m.roundNumber))].sort(
      (a, b) => (a ?? Number.MAX_SAFE_INTEGER) - (b ?? Number.MAX_SAFE_INTEGER),
    );
    if (numbers.length < 2) return [{ name: stage.name, matches: own }];
    return numbers.map((number) => {
      const round = own.filter((m) => m.roundNumber === number);
      return { name: round[0].roundLabel ?? stage.name, matches: round };
    });
  });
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
