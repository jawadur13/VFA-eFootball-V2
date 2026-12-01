/** What the page needs to know about each club beyond the record: its crest, short name and page. */
export type DrawTeam = { shortName: string; logoUrl: string | null; slug: string };
export type DrawTeams = Record<string, DrawTeam>;
