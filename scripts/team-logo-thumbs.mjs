/**
 * Make the small copy of each club crest (docs/18, speed phase 3).
 *
 * Crests are 512–960 px and up to 211 KB, shown at 20–96 px. For every club
 * whose crest has no copy yet, this fetches the crest, shrinks it to 192 px
 * (a 96 px badge on a 2× screen) as WebP, uploads it next to the original under
 * a name made from its content, and points `teams.logo_thumb_url` at it.
 *
 *   - **Nothing existing changes.** The original crest and `logo_url` stay as
 *     they are; the copy is a new file.
 *   - **Cached for good.** The file name changes whenever the picture does, so
 *     the copy is uploaded with a one-year `Cache-Control`.
 *   - **Never stale.** A crest change clears `logo_thumb_url` (migration
 *     0059), and the update below only lands if `logo_url` is still the crest
 *     the copy was made from. Run this again after a crest changes.
 *   - **Logged.** One `audit_log` row per club, as the owner.
 *
 *   node scripts/team-logo-thumbs.mjs --dry [--out <folder>]   make the copies, write nothing
 *   node scripts/team-logo-thumbs.mjs --apply --production    upload and link them
 *
 * Then expire the cache so pages pick the copies up:
 *   node scripts/refresh-cache.mjs teams
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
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

const SIZE = 192;
const BUCKET = "media";
const ONE_YEAR = "31536000";
const dry = process.argv.includes("--dry");
const outAt = process.argv.indexOf("--out");
const out = outAt > 0 ? process.argv[outAt + 1] : null;
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

const { data: teams, error } = await db
  .from("teams")
  .select("id, name, logo_url, logo_thumb_url")
  .not("logo_url", "is", null)
  .order("name");
if (error) {
  console.error(error.message);
  process.exit(1);
}
const todo = teams.filter((team) => !team.logo_thumb_url);
console.log(`${teams.length} crests, ${todo.length} without a small copy${dry ? " (dry run: nothing is written)" : ""}\n`);

const { data: owner } = dry ? { data: null } : await db.from("profiles").select("id").eq("is_owner", true).maybeSingle();
if (!dry && !owner) {
  console.error("No owner profile for the audit log.");
  process.exit(1);
}
if (out) mkdirSync(out, { recursive: true });

let before = 0;
let after = 0;
let failures = 0;
for (const team of todo) {
  process.stdout.write(`${team.name.padEnd(26)} `);
  try {
    const response = await fetch(team.logo_url);
    if (!response.ok) throw new Error(`${response.status} for the crest`);
    const original = Buffer.from(await response.arrayBuffer());
    const thumb = await sharp(original)
      .resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 82, effort: 6 })
      .toBuffer();
    before += original.length;
    after += thumb.length;
    process.stdout.write(`${kb(original.length).padStart(9)} → ${kb(thumb.length).padStart(8)}`);
    const name = `crest-thumb-${createHash("sha256").update(thumb).digest("hex").slice(0, 12)}.webp`;
    if (out) writeFileSync(join(out, `${team.id}-${name}`), thumb);
    if (dry) {
      console.log("   (not uploaded)");
      continue;
    }

    const path = `teams/${team.id}/${name}`;
    const { error: uploadError } = await db.storage
      .from(BUCKET)
      .upload(path, thumb, { contentType: "image/webp", cacheControl: ONE_YEAR, upsert: false });
    // The same picture again gives the same name: already there is fine.
    if (uploadError && !/exists|duplicate/i.test(uploadError.message)) throw new Error(`upload: ${uploadError.message}`);
    const { data: pub } = db.storage.from(BUCKET).getPublicUrl(path);

    const { data: linked, error: linkError } = await db
      .from("teams")
      .update({ logo_thumb_url: pub.publicUrl })
      .eq("id", team.id)
      .eq("logo_url", team.logo_url)
      .select("id");
    if (linkError) throw new Error(`link: ${linkError.message}`);
    if (!linked || linked.length !== 1) throw new Error("the crest changed while this ran; not linked");

    const { error: auditError } = await db.from("audit_log").insert({
      actor_id: owner.id,
      actor_name: "Small crest copy (owner's request, scripted)",
      action: "team.logo_thumb",
      entity: "teams",
      entity_id: team.id,
      after: { logo_thumb_url: pub.publicUrl, bytes: thumb.length },
    });
    if (auditError) throw new Error(`audit: ${auditError.message}`);
    console.log("   ok");
  } catch (problem) {
    failures += 1;
    console.log(`   FAILED: ${problem.message}`);
  }
}

console.log(`\n${kb(before)} of crests → ${kb(after)} of copies${failures ? `, ${failures} failed` : ""}.`);
if (!dry && todo.length > failures) console.log("Now run: node scripts/refresh-cache.mjs teams");
process.exit(failures ? 1 : 0);
