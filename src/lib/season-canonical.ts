/**
 * The live season is reachable twice: on the short paths (/results) and under
 * /seasons/<slug>/results. Only the short one should rank, so the archive
 * copy of a live season names it as canonical. Closed seasons stand alone.
 * `section` is the part after /seasons/<slug>, with its leading slash ("" for the root).
 */
export function archiveCanonical(
  status: string | undefined,
  section: string,
): { canonical: string } | undefined {
  if (status !== "active") return undefined;
  return { canonical: section === "" ? "/" : section };
}
