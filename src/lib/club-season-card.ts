/**
 * The "this season" card shown under an article that is about one club.
 *
 * Pure shaping over `getClubHistory().seasons` (already cached and tagged), so
 * the card costs no new read of its own.
 */

export type CardSeason = {
  seasonNumber: number;
  seasonName: string;
  seasonSlug: string;
  competitionCode: string;
  rank: number | null;
  record: {
    played: number;
    won: number;
    drawn: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
    goalDiff: number;
  };
};

export type SeasonCard = {
  seasonNumber: number;
  seasonName: string;
  seasonSlug: string;
  /** League position, when one of the season's competitions had a table. */
  rank: number | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
};

export function latestSeasonCard(seasons: readonly CardSeason[]): SeasonCard | null {
  if (seasons.length === 0) return null;
  const newest = Math.max(...seasons.map((s) => s.seasonNumber));
  const rows = seasons.filter((s) => s.seasonNumber === newest);
  const first = rows[0];
  const card: SeasonCard = {
    seasonNumber: newest,
    seasonName: first.seasonName,
    seasonSlug: first.seasonSlug,
    rank: rows.find((r) => r.rank !== null)?.rank ?? null,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
  };
  for (const { record } of rows) {
    card.played += record.played;
    card.won += record.won;
    card.drawn += record.drawn;
    card.lost += record.lost;
    card.goalsFor += record.goalsFor;
    card.goalsAgainst += record.goalsAgainst;
  }
  card.goalDiff = card.goalsFor - card.goalsAgainst;
  return card;
}
