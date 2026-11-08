/** A bid step typed in CR with at most one decimal, as integer tenths; null when it is not that. */
export function parseStepCR(s: string): number | null {
  const t = s.trim();
  if (!/^\d+(\.\d)?$/.test(t)) return null;
  return Math.round(Number(t) * 10);
}
