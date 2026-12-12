/**
 * The rules behind scripts/player-photos.mjs, kept apart so they are tested
 * without a database (src/lib/player-photos-script.test.ts).
 */

/** The same side as PHOTO_SIZE in src/lib/photo-resize.ts; a test holds them equal. */
export const PHOTO_SIZE = 256;

const PICTURE = /\.(png|jpe?g|webp|avif)$/i;

/** Letters that are not an accent on another letter, as Postgres `unaccent` writes them. */
const LETTERS = { ß: "ss", ı: "i", ø: "o", æ: "ae", œ: "oe", đ: "d", ð: "d", ł: "l", þ: "th", ħ: "h" };

/**
 * A name as `players.search_key` holds it (migration 0018): lower case,
 * accents folded, letters and digits only. The key is unique in the database,
 * so two players can never answer to the same file.
 *
 * @param {string} name
 */
export function playerKey(name) {
  return name
    .toLowerCase()
    .replace(/[ßıøæœđðłþħ]/g, (letter) => LETTERS[/** @type {keyof typeof LETTERS} */ (letter)])
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]/g, "");
}

/** How many single-letter changes turn one key into the other. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

function suggest(key, players) {
  if (key.length < 4) return [];
  return players
    .filter(({ search_key: other }) =>
      other.includes(key) || (other.length >= 4 && key.includes(other)) || distance(key, other) <= 2)
    .slice(0, 3)
    .map((player) => player.name);
}

/**
 * Which file is whose. Only an exact key matches: a wrong face on a public
 * page is worse than a missing one, so a near miss is reported and not used.
 *
 * A player who has a photo keeps it, unless `mayReplace` says otherwise.
 *
 * @template {{ id: string, name: string, search_key: string, photo_url: string | null }} P
 * @param {string[]} files
 * @param {P[]} players
 * @param {(player: P) => boolean} [mayReplace]
 */
export function matchPhotos(files, players, mayReplace = () => false) {
  const byKey = new Map(players.map((player) => [player.search_key, player]));
  /** @type {string[]} */
  const ignored = [];
  /** @type {{ file: string, suggestions: string[] }[]} */
  const unknown = [];
  /** @type {Map<P, string[]>} */
  const found = new Map();

  for (const file of files) {
    if (!PICTURE.test(file)) {
      ignored.push(file);
      continue;
    }
    const key = playerKey(file.replace(PICTURE, ""));
    const player = byKey.get(key);
    if (player) found.set(player, [...(found.get(player) ?? []), file]);
    else unknown.push({ file, suggestions: suggest(key, players) });
  }

  /** @type {{ file: string, player: P }[]} */
  const matched = [];
  /** @type {{ file: string, name: string }[]} */
  const hasPhoto = [];
  /** @type {{ name: string, files: string[] }[]} */
  const twice = [];
  for (const [player, own] of found) {
    if (own.length > 1) twice.push({ name: player.name, files: own });
    else if (player.photo_url && !mayReplace(player)) hasPhoto.push({ file: own[0], name: player.name });
    else matched.push({ file: own[0], player });
  }
  return { matched, hasPhoto, twice, unknown, ignored };
}

/**
 * Why a picture may not go up yet, or null. A licence other than public domain
 * or CC0 asks for the author's name on the site, so the credit must be on
 * record (src/lib/photo-credits.json) before the photo is.
 *
 * @param {{ licence: string } | undefined} source from the folder's sources.json
 * @param {object | undefined} credit what is on record for this picture
 */
export function creditProblem(source, credit) {
  if (!source || credit || /^(public domain|cc0)/i.test(source.licence)) return null;
  return `${source.licence} needs a credit on the site first: run --dry --credits, commit, deploy`;
}
