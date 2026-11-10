import { formatDate } from "@/lib/labels";

/**
 * One head-to-head row's caption. The date is the Gameweek's first day, not the
 * day the match was played (matches have no kickoff time), so it says
 * "w/c" (week commencing).
 */
export function meetingCaption(parts: {
  gameweekNumber: number | null;
  date: string | null;
  seasonName: string | null;
  competitionName: string;
}): string {
  const gameweek = parts.gameweekNumber !== null ? `GW ${parts.gameweekNumber}` : null;
  const week = parts.date ? `w/c ${formatDate(parts.date, "short")}` : null;
  return [[gameweek, week].filter(Boolean).join(" · "), parts.seasonName, parts.competitionName]
    .filter(Boolean)
    .join(" · ");
}
