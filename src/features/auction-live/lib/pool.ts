import { matchesText } from "@/lib/filter";

/**
 * Pool search: the site's own matcher (`@/lib/filter`), so accents and case never
 * decide a match ("aguero" finds Agüero) but a missing letter does ("haland" is not Haaland).
 */
export const matchesPlayer = (name: string | null | undefined, query: string) => matchesText([name], query);
