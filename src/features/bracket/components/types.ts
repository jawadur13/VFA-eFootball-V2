import type { BracketClub } from "../structure";

/** A club in the bracket with what the page adds to the record: its short name and crest. */
export type ClubView = BracketClub & { shortName: string; logoUrl: string | null };
