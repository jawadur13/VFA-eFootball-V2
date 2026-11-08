/** The season a competition link should fall back to when no season is running. */
export function fallbackSeasonSlug(seasons: { slug: string; status: string; number: number }[]): string | null {
  const played = seasons.filter((s) => s.status !== "upcoming").sort((a, b) => b.number - a.number);
  return played[0]?.slug ?? null;
}
