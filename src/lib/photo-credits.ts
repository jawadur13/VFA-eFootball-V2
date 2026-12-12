import data from "./photo-credits.json";

/**
 * Who took the player photos, and under what licence (docs/18, "Player photos").
 *
 * Keyed by the photo's file name, which `scripts/player-photos.mjs` makes from
 * the picture itself. So a credit belongs to one picture: replace a photo in
 * the admin panel and the old photographer's name goes with it.
 *
 * CC BY and CC BY-SA ask for the author, the licence and a note that the
 * picture was changed. The player's page gives the first two beside the photo
 * and links to /photo-credits, which has all three.
 */
export type PhotoCredit = {
  file: string;
  player: string;
  author: string;
  licence: string;
  licenceUrl: string | null;
  source: string;
};

const CREDITS = data as Record<string, Omit<PhotoCredit, "file">>;

/** Public domain and CC0 ask for nothing; everything else here asks for a name. */
export function needsCredit(licence: string): boolean {
  return !/^(public domain|cc0)/i.test(licence);
}

/** The credit for the photo at this address, or null when there is none on record. */
export function creditFor(photoUrl: string | null | undefined): PhotoCredit | null {
  const file = photoUrl?.split("?")[0].split("/").pop();
  if (!file || !Object.hasOwn(CREDITS, file)) return null;
  return { file, ...CREDITS[file] };
}

/** The credits of the photos on show, by player. A replaced photo drops out. */
export function creditsInUse(photoUrls: readonly (string | null)[]): PhotoCredit[] {
  return photoUrls
    .map(creditFor)
    .filter((credit) => credit !== null)
    .sort((a, b) => a.player.localeCompare(b.player));
}

/** Every credit on record, by player. */
export function allPhotoCredits(): PhotoCredit[] {
  return Object.entries(CREDITS)
    .map(([file, credit]) => ({ file, ...credit }))
    .sort((a, b) => a.player.localeCompare(b.player));
}
