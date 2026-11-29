/**
 * Pure rules for a club page: how a club's history is grouped, which tab opens,
 * and which tabs exist at all.
 */

export type HistoryMatch = {
  id: string;
  status: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  seasonNumber: number | null;
  seasonName: string | null;
  seasonSlug: string | null;
};

export type SeasonRecord = { played: number; won: number; drawn: number; lost: number };

export type SeasonGroup<T extends HistoryMatch> = {
  key: string;
  seasonNumber: number | null;
  seasonName: string;
  seasonSlug: string | null;
  record: SeasonRecord;
  matches: T[];
};

/**
 * One group per season, newest first, each with the club's own W/D/L.
 *
 * A match counts toward the record only once it is played and scored. A tie
 * settled on penalties is a draw, as it is everywhere else on the site, so the
 * record is read from the scores alone. Matches keep the order they came in
 * (the caller already ordered them within a season).
 */
export function groupMatchesBySeason<T extends HistoryMatch>(
  matches: T[],
  teamId: string,
): SeasonGroup<T>[] {
  const groups = new Map<string, SeasonGroup<T>>();

  for (const match of matches) {
    const key = match.seasonNumber === null ? "none" : String(match.seasonNumber);
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        seasonNumber: match.seasonNumber,
        seasonName: match.seasonName ?? "Earlier",
        seasonSlug: match.seasonSlug,
        record: { played: 0, won: 0, drawn: 0, lost: 0 },
        matches: [],
      };
      groups.set(key, group);
    }
    group.matches.push(match);

    if (match.status !== "played" || match.homeScore === null || match.awayScore === null) continue;
    const home = match.homeTeamId === teamId;
    const scored = home ? match.homeScore : match.awayScore;
    const conceded = home ? match.awayScore : match.homeScore;
    group.record.played++;
    if (scored > conceded) group.record.won++;
    else if (scored < conceded) group.record.lost++;
    else group.record.drawn++;
  }

  return [...groups.values()].sort((a, b) => (b.seasonNumber ?? -1) - (a.seasonNumber ?? -1));
}

export type SeasonSection<T extends HistoryMatch, S> = SeasonGroup<T> & { squad: S | null };

/**
 * Season groups joined with the squads recorded for them. A season that has a
 * squad but no matches (or the other way round) still gets a section; the
 * result is newest first.
 */
export function seasonSections<
  T extends HistoryMatch,
  S extends { seasonNumber: number; seasonName: string },
>(groups: SeasonGroup<T>[], squads: S[]): SeasonSection<T, S>[] {
  const sections = new Map<string, SeasonSection<T, S>>();
  for (const group of groups) sections.set(group.key, { ...group, squad: null });

  for (const squad of squads) {
    const key = String(squad.seasonNumber);
    const existing = sections.get(key);
    if (existing) existing.squad = squad;
    else
      sections.set(key, {
        key,
        seasonNumber: squad.seasonNumber,
        seasonName: squad.seasonName,
        seasonSlug: null,
        record: { played: 0, won: 0, drawn: 0, lost: 0 },
        matches: [],
        squad,
      });
  }

  return [...sections.values()].sort((a, b) => (b.seasonNumber ?? -1) - (a.seasonNumber ?? -1));
}

/**
 * The tab a club page opens on. In the off-season (nothing in the current
 * season yet) the past is the only thing worth opening.
 */
export function defaultTeamTab(input: {
  seasonMatches: number;
  hasHistory: boolean;
}): "overview" | "history" {
  return input.seasonMatches === 0 && input.hasHistory ? "history" : "overview";
}

/**
 * The tab to show for a `?tab=` value. A tab that is hidden (empty squad, no
 * fixtures) or unknown falls back to the default, so a stale link never lands
 * on a panel with no trigger.
 */
export function resolveTeamTab(
  requested: string | undefined,
  visible: readonly string[],
  fallback: string,
): string {
  return requested && visible.includes(requested) ? requested : fallback;
}

export type TeamTab = "overview" | "squad" | "fixtures" | "results" | "history" | "opponents" | "friendlies";

/** The tabs that have something behind them, in display order. */
export function visibleTeamTabs(input: {
  squad: number;
  fixtures: number;
  hasHistory: boolean;
  opponents: number;
  /** Friendlies the club has played or has coming up (0057). */
  friendlies?: number;
}): TeamTab[] {
  const tabs: TeamTab[] = ["overview"];
  if (input.squad > 0) tabs.push("squad");
  if (input.fixtures > 0) tabs.push("fixtures");
  tabs.push("results");
  if (input.hasHistory) tabs.push("history");
  if (input.opponents > 0) tabs.push("opponents");
  if ((input.friendlies ?? 0) > 0) tabs.push("friendlies");
  return tabs;
}

/** The key of the section that shows the match preview: the newest one that has matches. */
export function previewSectionKey(sections: { key: string; matches: unknown[] }[]): string | null {
  return sections.find((section) => section.matches.length > 0)?.key ?? null;
}

/** "GW 3–7", "from GW 3" (still there), "to GW 7", or null for a whole season. */
export function gameweekSpan(from: number | null, to: number | null): string | null {
  if (from === null && to === null) return null;
  if (to === null) return `from GW ${from}`;
  if (from === null) return `to GW ${to}`;
  return `GW ${from}–${to}`;
}
