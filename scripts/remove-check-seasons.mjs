#!/usr/bin/env node
/**
 * Remove the seasons a check script left behind.
 *
 * `db:season-close-check` creates a throwaway season, closes it, and deletes it
 * again — unless it is interrupted, in which case its cleanup never runs. Two
 * survived that way and reached the public site: they were listed on `/seasons`
 * and their invented championships were on `/honours`, crediting Apex Aces and
 * Athletico Madrid with titles they never won.
 *
 * **It will not touch a real season.** Two independent conditions have to hold,
 * and the slug is the stronger of them: a number above 1000 could one day be a
 * typo in the admin, but nothing types `close-check-` by hand.
 *
 * The season row is set back to `upcoming` before the delete. A completed
 * season is locked by a database trigger that rejects writes to its
 * competitions and matches, and the cascade from `seasons` is exactly such a
 * write — so the lock has to come off first or the delete is refused.
 *
 *   node scripts/remove-check-seasons.mjs --dry
 *   node scripts/remove-check-seasons.mjs
 */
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

/** What a leftover looks like. Both must be true. */
const SLUG_PREFIX = "close-check-";
const MIN_NUMBER = 1000;

const must = (result, what) => {
  if (result.error) {
    console.error(`${what}: ${result.error.message}`);
    process.exit(1);
  }
  return result.data;
};

const candidates = must(
  await db.from("seasons").select("id, number, name, slug, status").gte("number", MIN_NUMBER),
  "seasons",
);
const doomed = candidates.filter((s) => s.slug.startsWith(SLUG_PREFIX));
const spared = candidates.filter((s) => !s.slug.startsWith(SLUG_PREFIX));

for (const s of spared) {
  console.log(`  kept   Season ${s.number} (${s.slug}) — numbered high but not a check season`);
}

if (doomed.length === 0) {
  console.log("Nothing to remove.");
  process.exit(0);
}

for (const season of doomed) {
  const ids = [season.id];
  const comps = must(
    await db.from("competitions").select("id").eq("season_id", season.id),
    "competitions",
  );
  const compIds = comps.map((c) => c.id);
  const matches =
    compIds.length > 0
      ? must(await db.from("matches").select("id").in("competition_id", compIds), "matches")
      : [];
  const awards = must(
    await db.from("season_awards").select("kind").in("season_id", ids),
    "awards",
  );

  const summary =
    `${comps.length} competition${comps.length === 1 ? "" : "s"}, ` +
    `${matches.length} match${matches.length === 1 ? "" : "es"}, ` +
    `${awards.length} award${awards.length === 1 ? "" : "s"}`;

  if (dry) {
    console.log(`  would remove  Season ${season.number} (${season.slug}) — ${summary}`);
    continue;
  }

  // The lock first, or the cascade below is refused.
  const { error: unlock } = await db
    .from("seasons")
    .update({ status: "upcoming", closed_at: null, ended_on: null })
    .eq("id", season.id);
  if (unlock) {
    console.log(`  FAILED  ${season.slug} — could not unlock: ${unlock.message}`);
    continue;
  }

  const { error } = await db.from("seasons").delete().eq("id", season.id);
  if (error) {
    console.log(`  FAILED  ${season.slug} — ${error.message}`);
    continue;
  }
  console.log(`  removed  Season ${season.number} (${season.slug}) — ${summary}`);
}

const left = must(
  await db.from("seasons").select("number, slug").gte("number", MIN_NUMBER),
  "seasons",
);
console.log(
  `\n${dry ? "Nothing was written." : `${left.filter((s) => s.slug.startsWith(SLUG_PREFIX)).length} check seasons remain.`}`,
);
