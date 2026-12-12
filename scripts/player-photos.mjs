/**
 * Add player photos from a folder (docs/18, "Player photos").
 *
 * Name each file after the player — `Ousmane Dembélé.jpg`, `ousmane-dembele.png`
 * and `OUSMANE_DEMBELE.webp` are all the same player. Each picture is cropped
 * square from the top, shrunk to 256 px WebP (about 10 KB), uploaded, and put on
 * the player's row.
 *
 *   - **Nothing existing changes** unless you say `--replace`. Even then it only
 *     replaces photos this script added (they have a credit on record), never
 *     one uploaded by hand in the admin panel. The old file stays in Storage,
 *     and the audit row keeps its address.
 *   - **Never a guess.** A file whose name is not exactly a player's is listed
 *     with the nearest names and left out. So are two files for one player.
 *   - **Cached for good.** The file name is made from the picture, so it is
 *     uploaded with a one-year `Cache-Control`.
 *   - **Credited.** A `sources.json` in the folder says where each picture came
 *     from: `{ "Pedri.jpg": { "author", "licence", "licenceUrl", "source" } }`.
 *     `--credits` copies that into src/lib/photo-credits.json. A picture whose
 *     licence asks for a credit is refused until its credit is there, so commit
 *     and deploy the file first.
 *   - **Logged.** One `audit_log` row per player, as the owner.
 *
 *   node scripts/player-photos.mjs <folder> --dry [--out <folder>]   check names and sizes, write nothing
 *   node scripts/player-photos.mjs <folder> --dry --credits          the same, and record the credits in the repo
 *   node scripts/player-photos.mjs <folder> --apply --production     upload and link them
 *   add --replace to any of these to put better pictures in place of earlier ones
 *
 * Then expire the cache so pages pick the photos up:
 *   node scripts/refresh-cache.mjs players
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";
import { PHOTO_SIZE, creditProblem, matchPhotos } from "./lib/player-photos.mjs";

const folder = process.argv[2];
if (!folder || folder.startsWith("--")) {
  console.error("Which folder? node scripts/player-photos.mjs <folder> --dry");
  process.exit(1);
}

loadEnv();
assertSafeTarget({ readOnly: ["--dry"] });
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const BUCKET = "media";
const ONE_YEAR = "31536000";
const PAGE = 1000;
const dry = process.argv.includes("--dry");
const outAt = process.argv.indexOf("--out");
const out = outAt > 0 ? process.argv[outAt + 1] : null;
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

const SOURCES = "sources.json";
const CREDITS = new URL("../src/lib/photo-credits.json", import.meta.url);
const sourcesFile = join(folder, SOURCES);
const sources = existsSync(sourcesFile) ? JSON.parse(readFileSync(sourcesFile, "utf8")) : {};
const credits = JSON.parse(readFileSync(CREDITS, "utf8"));
const record = process.argv.includes("--credits");

const players = [];
for (let from = 0; ; from += PAGE) {
  const { data, error } = await db
    .from("players")
    .select("id, name, search_key, photo_url")
    .order("id")
    .range(from, from + PAGE - 1);
  if (error) {
    console.error(error.message);
    process.exit(1);
  }
  players.push(...data);
  if (data.length < PAGE) break;
}

const files = readdirSync(folder, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name !== SOURCES)
  .map((entry) => entry.name)
  .sort();
const onRecord = (player) => Object.hasOwn(credits, player.photo_url.split("/").pop());
const { matched, hasPhoto, twice, unknown, ignored } = matchPhotos(
  files,
  players,
  process.argv.includes("--replace") ? onRecord : undefined,
);
const replacing = matched.filter(({ player }) => player.photo_url).length;
console.log(
  `${files.length} files, ${matched.length - replacing} to add, ${replacing} to replace${dry ? " (dry run: nothing is written)" : ""}\n`,
);

const { data: owner } = dry
  ? { data: null }
  : await db.from("profiles").select("id").eq("is_owner", true).maybeSingle();
if (!dry && !owner) {
  console.error("No owner profile for the audit log.");
  process.exit(1);
}
if (out) mkdirSync(out, { recursive: true });

let before = 0;
let after = 0;
let added = 0;
let failures = 0;
for (const { file, player } of matched) {
  process.stdout.write(`${player.name.padEnd(28)} `);
  try {
    const original = readFileSync(join(folder, file));
    // `autoOrient` first: a phone stores a portrait sideways and says so in EXIF.
    const upright = await sharp(original).autoOrient().toBuffer({ resolveWithObject: true });
    const size = Math.min(upright.info.width, upright.info.height, PHOTO_SIZE);
    const photo = await sharp(upright.data)
      .resize(size, size, { fit: "cover", position: "top" })
      .webp({ quality: 82, effort: 6 })
      .toBuffer();
    before += original.length;
    after += photo.length;
    process.stdout.write(`${kb(original.length).padStart(10)} → ${kb(photo.length).padStart(8)}`);
    if (size < 112) process.stdout.write(`   small: only ${size} px`);
    const name = `photo-${createHash("sha256").update(photo).digest("hex").slice(0, 12)}.webp`;
    if (out) writeFileSync(join(out, `${player.search_key}.webp`), photo);
    const source = sources[file];
    if (record && source) credits[name] = { player: player.name, ...source };
    const problem = record ? null : creditProblem(source, credits[name]);
    if (dry) {
      console.log(`   (not uploaded)${problem ? `   ${problem}` : ""}`);
      continue;
    }
    if (problem) throw new Error(problem);

    const path = `players/${player.id}/${name}`;
    const { error: uploadError } = await db.storage
      .from(BUCKET)
      .upload(path, photo, { contentType: "image/webp", cacheControl: ONE_YEAR, upsert: false });
    // The same picture again gives the same name: already there is fine.
    if (uploadError && !/exists|duplicate/i.test(uploadError.message)) throw new Error(`upload: ${uploadError.message}`);
    const { data: pub } = db.storage.from(BUCKET).getPublicUrl(path);

    if (player.photo_url === pub.publicUrl) {
      console.log("   already this picture");
      continue;
    }
    // Only if the row still holds what was read at the start.
    const row = db.from("players").update({ photo_url: pub.publicUrl }).eq("id", player.id);
    const { data: linked, error: linkError } = await (player.photo_url
      ? row.eq("photo_url", player.photo_url)
      : row.is("photo_url", null)
    ).select("id");
    if (linkError) throw new Error(`link: ${linkError.message}`);
    if (!linked || linked.length !== 1) throw new Error("the photo changed while this ran; not linked");

    const { error: auditError } = await db.from("audit_log").insert({
      actor_id: owner.id,
      actor_name: "Player photo (owner's request, scripted)",
      action: "player.photo",
      entity: "players",
      entity_id: player.id,
      before: player.photo_url ? { photo_url: player.photo_url } : null,
      after: { photo_url: pub.publicUrl, bytes: photo.length },
    });
    if (auditError) throw new Error(`audit: ${auditError.message}`);
    added += 1;
    console.log("   ok");
  } catch (problem) {
    failures += 1;
    console.log(`   FAILED: ${problem.message}`);
  }
}

if (record) {
  const sorted = Object.entries(credits).sort(([, a], [, b]) => a.player.localeCompare(b.player));
  writeFileSync(CREDITS, `${JSON.stringify(Object.fromEntries(sorted), null, 2)}\n`);
  console.log(`\n${sorted.length} credits in src/lib/photo-credits.json. Commit and deploy it before --apply.`);
}

const list = (title, lines) => {
  if (lines.length > 0) console.log(`\n${title}\n${lines.map((line) => `  ${line}`).join("\n")}`);
};
list(
  "No player has this name (rename the file):",
  unknown.map(({ file, suggestions }) => `${file}${suggestions.length > 0 ? `   did you mean: ${suggestions.join(", ")}?` : ""}`),
);
list("Two files for one player (keep one):", twice.map(({ name, files: own }) => `${name}: ${own.join(", ")}`));
list("Already has a photo (left alone):", hasPhoto.map(({ file, name }) => `${name}: ${file}`));
list("Not a PNG, JPEG, WebP or AVIF:", ignored);

console.log(`\n${kb(before)} of pictures → ${kb(after)} of photos${failures ? `, ${failures} failed` : ""}.`);
if (added > 0) console.log("Now run: node scripts/refresh-cache.mjs players");
process.exit(failures ? 1 : 0);
