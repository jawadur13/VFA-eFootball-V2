/**
 * Crests for the seventeen clubs that stopped playing.
 *
 * Every retired club has been drawn as an initials circle since the archive
 * went in, because none of them had a `logo_url`. The association supplied the
 * artwork; this puts it where the twelve active clubs keep theirs —
 * `media/teams/<team id>/crest.png` — and points `teams.logo_url` at it.
 *
 * **Resized, not uploaded as given.** The files are 1920×1920 and about 5 MB
 * each; the `media` bucket refuses anything over 2 MB, and the existing crests
 * are 512×512 at around 100 KB. A crest is drawn at 20 to 72 pixels, so the
 * smaller file is not a compromise — it is the right size, and matching what is
 * already there means the club pages look like one set rather than two.
 *
 * The mapping is written out by hand rather than matched from the filenames.
 * Two of them are spelt differently from the club — `matriskk` for Matriskx FC,
 * `tatakea` for Tatakae FC — and a fuzzy match that got one of those wrong
 * would put the wrong badge on a club and nothing would complain.
 *
 *   node scripts/import-retired-crests.mjs --dry
 *   node scripts/import-retired-crests.mjs
 */
import { readFileSync, existsSync } from "node:fs";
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

const dry = process.argv.includes("--dry");

/** What the existing crests are, so these match rather than merely fit. */
const SIZE = 512;

/** File → club slug. Written out, for the reason in the header. */
const CRESTS = [
  ["01_apex_aces.png", "apex-aces"],
  ["02_athletico_madrid.png", "athletico-madrid"],
  ["03_chaos_fc.png", "chaos-fc"],
  ["04_chatgaiya_fc.png", "chatgaiya-fc"],
  ["05_dragonstone_fc.png", "dragonstone-fc"],
  ["06_dynasty_3176.png", "dynasty-3176"],
  ["07_fc_narsingdi_blasters.png", "fc-narsingdi-blasters"],
  ["08_ginger_fc.png", "ginger-fc"],
  ["09_lieutenant_fc.png", "lieutenant-fc"],
  ["10_lords_fc.png", "lords-fc"],
  ["11_matriskk_fc.png", "matriskx-fc"],
  ["12_playmaker_fc.png", "playmaker-fc"],
  ["13_reybon_xi.png", "reybon-xi"],
  ["14_tatakea_fc.png", "tatakae-fc"],
  ["15_urban_warriors.png", "urban-warriors"],
  ["16_vampire_fc.png", "vampire-fc"],
  ["17_var_team.png", "var-team"],
];

const FOLDER = "docs/logo";

const { data: teams, error } = await db
  .from("teams")
  .select("id, name, slug, status, logo_url")
  .in(
    "slug",
    CRESTS.map(([, slug]) => slug),
  );
if (error) {
  console.error(error.message);
  process.exit(1);
}

const missing = CRESTS.filter(([, slug]) => !teams.some((t) => t.slug === slug));
if (missing.length > 0) {
  console.error(`No club with slug: ${missing.map(([, s]) => s).join(", ")}`);
  process.exit(1);
}

let done = 0;
let failures = 0;

for (const [file, slug] of CRESTS) {
  const team = teams.find((t) => t.slug === slug);
  const path = `${FOLDER}/${file}`;
  const label = `${team.name.padEnd(24)}`;

  if (!existsSync(path)) {
    console.log(`${label} FAILED — no such file: ${path}`);
    failures += 1;
    continue;
  }

  try {
    const source = readFileSync(path);
    const before = await sharp(source).metadata();
    const crest = await sharp(source)
      // `contain` rather than `cover`: a crest is a whole shape, and cropping
      // one to fill a square cuts the edges off a badge that is not square.
      .resize(SIZE, SIZE, {
        fit: "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      /*
        A palette PNG, not a full-colour one. These are flat illustrated
        badges, so 256 colours lose nothing you can see at the sizes a crest is
        drawn at — and it takes 745 KB down to 148 KB, which is what the crests
        already in the bucket weigh. Transparency survives, which rules out
        JPEG, and `.png` keeps the file where every other crest lives.
      */
      .png({ compressionLevel: 9, palette: true, quality: 90 })
      .toBuffer();

    const size = `${before.width}×${before.height} ${Math.round(source.length / 1024)}kb → ${SIZE}×${SIZE} ${Math.round(crest.length / 1024)}kb`;

    if (dry) {
      console.log(`${label} would upload   ${size}`);
      done += 1;
      continue;
    }

    const objectPath = `teams/${team.id}/crest.png`;
    const { error: upload } = await db.storage
      .from("media")
      .upload(objectPath, crest, { contentType: "image/png", upsert: true });
    if (upload) throw new Error(upload.message);

    const {
      data: { publicUrl },
    } = db.storage.from("media").getPublicUrl(objectPath);

    const { error: write } = await db
      .from("teams")
      .update({ logo_url: publicUrl })
      .eq("id", team.id);
    if (write) throw new Error(write.message);

    console.log(`${label} ${size}`);
    done += 1;
  } catch (problem) {
    console.log(`${label} FAILED — ${problem.message}`);
    failures += 1;
  }
}

console.log(
  failures > 0
    ? `\n${done} done, ${failures} FAILED.`
    : dry
      ? `\nAll ${done} would go through. Re-run without --dry.`
      : `\nAll ${done} crests are in place.`,
);
process.exitCode = failures === 0 ? 0 : 1;
