/**
 * Bring the twelve Season 8 crests across from the old site.
 *
 * The old site (vfa-efootball.pro.bd) has a real crest for every club in
 * Season 8 and this project had none for any of its 24 real clubs — the eight
 * that did were the generated demo ones. These are the league's own badges, on
 * the league's own site, moved to the league's other site.
 *
 * Each is fetched once, resized to 512×512 and re-encoded as PNG:
 *
 *   - three of the originals are over the `media` bucket's 2 MB limit (one is
 *     2.8 MB) and would be refused as they are;
 *   - every original is square, so `fit: contain` never actually pads; it is
 *     there so a future non-square crest is letterboxed rather than cropped
 *     through the middle of a shield;
 *   - PNG rather than WebP because the share cards render through Satori,
 *     which reads PNG and JPEG and not WebP — so the crest that goes in here
 *     is the one that can appear on a share card later (docs/next.md §3.2);
 *   - `palette: true`, which is where most of the saving comes from. Badge art
 *     is flat colour and quantises almost losslessly: 512×512 palette PNGs
 *     come out two to three times smaller than truecolour ones (587 KB → 211
 *     KB for the largest), and every crest lands under 220 KB.
 *
 * Safe to re-run: the same object path is overwritten each time.
 *
 *   node scripts/season-09-crests.mjs [--dry]
 */
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";

loadEnv();
assertSafeTarget({ readOnly: ["--dry"] });
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);

const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const OLD_SITE = "https://vfa-efootball.pro.bd/assets/images/logos";
const SIZE = 512;
const LIMIT = 2 * 1024 * 1024; // the bucket's own ceiling
const dry = process.argv.includes("--dry");

/**
 * Our slug → the old site's filename.
 *
 * Written out rather than derived: three of them differ. The old site drops
 * the article from "The Destroyers FC", and two clubs were renamed by
 * migration 0019 — Beast Era gained its "FC" and Spartan Shield became Scarlet
 * Shield XI, which is why our slug now matches the old site's for both.
 */
const CRESTS = {
  "astral-warriors": "astral-warriors.jpg",
  "beast-era-fc": "beast-era-fc.png",
  "blaze-dominion-fc": "blaze-dominion-fc.png",
  "the-hate-central-fc": "the-hate-central-fc.png",
  "the-destroyers-fc": "destroyers-fc.jpg",
  "dream-fail-team": "dream-fail-team.jpg",
  "invincible-gunners": "invincible-gunners.png",
  "mystic-spyder": "mystic-spyder.jpg",
  "nr-elite": "nr-elite.png",
  "scarlet-shield-xi": "scarlet-shield-xi.png",
  "star-vipers-cf": "star-vipers-cf.jpg",
  "wretchedly-terrible-fc": "wretchedly-terrible-fc.png",
};

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

const { data: teams, error } = await db
  .from("teams")
  .select("id, name, slug, logo_url")
  .in("slug", Object.keys(CRESTS));

if (error) {
  console.error(error.message);
  process.exit(1);
}

const missing = Object.keys(CRESTS).filter((s) => !teams.some((t) => t.slug === s));
if (missing.length > 0) {
  console.error(`No club with slug: ${missing.join(", ")}`);
  console.error("Has migration 0019 been applied?");
  process.exit(1);
}

console.log(`${teams.length} crests${dry ? " (dry run — nothing is written)" : ""}\n`);

let failures = 0;

for (const team of teams.sort((a, b) => a.name.localeCompare(b.name))) {
  const source = `${OLD_SITE}/${CRESTS[team.slug]}`;
  process.stdout.write(`${team.name.padEnd(24)} `);

  try {
    const response = await fetch(source);
    if (!response.ok) throw new Error(`${response.status} from the old site`);
    const original = Buffer.from(await response.arrayBuffer());

    const crest = await sharp(original)
      .resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9, palette: true })
      .toBuffer();

    // Should never fire at 512×512, but a crest that is refused by the bucket
    // is better caught here with its size named than as a storage error.
    if (crest.length > LIMIT) throw new Error(`still ${kb(crest.length)} after resizing`);

    process.stdout.write(
      `${kb(original.length).padStart(8)} → ${kb(crest.length).padStart(7)}`,
    );

    if (dry) {
      console.log("   (not uploaded)");
      continue;
    }

    const path = `teams/${team.id}/crest.png`;
    const { error: uploadError } = await db.storage
      .from("media")
      .upload(path, crest, { contentType: "image/png", upsert: true });
    if (uploadError) throw new Error(`upload: ${uploadError.message}`);

    const { data: pub } = db.storage.from("media").getPublicUrl(path);
    const { error: linkError } = await db
      .from("teams")
      .update({ logo_url: pub.publicUrl })
      .eq("id", team.id);
    if (linkError) throw new Error(`link: ${linkError.message}`);

    console.log("   ok");
  } catch (problem) {
    failures += 1;
    console.log(`   FAILED — ${problem.message}`);
  }
}

console.log(
  failures > 0
    ? `\n${failures} of ${teams.length} failed.`
    : dry
      ? `\nAll ${teams.length} would go through. Re-run without --dry to write them.`
      : `\nAll ${teams.length} crests are in place.`,
);
process.exit(failures === 0 ? 0 : 1);
