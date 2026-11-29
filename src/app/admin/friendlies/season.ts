/** The season a new friendly belongs to by default: the one being played, else the next one, else the latest. */
export function defaultSeasonId(seasons: { id: string; status: string }[]): string {
  return (seasons.find((s) => s.status === "active") ?? seasons.find((s) => s.status === "upcoming") ?? seasons[0])?.id ?? "";
}
