#!/usr/bin/env node
/**
 * Looks at the old VFA database and reports what is in it. Reads nothing else.
 *
 * Before anything can be imported, its shape has to be known — the old project
 * was built by someone else at some other time, and nothing about its tables
 * or column names can be assumed from this one. So this connects, lists what
 * it can reach, counts the rows and prints one sample of each, and stops.
 *
 * **It writes nothing, to either database.** Import comes later, as a separate
 * script, once there is something real to map.
 *
 * Credentials live in `.env.legacy`, not `.env.local` — a borrowed key for a
 * database that is about to be deleted has no business sitting beside the ones
 * this project runs on. Both are gitignored by the `.env*` rule.
 *
 *   LEGACY_SUPABASE_URL=https://<old-project-ref>.supabase.co
 *   LEGACY_SUPABASE_KEY=<a key that can read>
 *
 *   node scripts/legacy-inspect.mjs
 *   node scripts/legacy-inspect.mjs --table matches --rows 5
 */

import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "./lib/env.mjs";

loadEnv("../../.env.legacy");

const { LEGACY_SUPABASE_URL, LEGACY_SUPABASE_KEY } = process.env;

if (!LEGACY_SUPABASE_URL || !LEGACY_SUPABASE_KEY) {
  console.error(`
Nothing to connect to.

Create .env.legacy in the project root — gitignored, and kept apart from
.env.local so a borrowed key never sits beside the live ones:

  LEGACY_SUPABASE_URL=https://<old-project-ref>.supabase.co
  LEGACY_SUPABASE_KEY=<key>

On which key to use, see docs/archive-import.md §9.
`);
  process.exit(1);
}

const db = createClient(LEGACY_SUPABASE_URL, LEGACY_SUPABASE_KEY, {
  auth: { persistSession: false },
});

const arg = (name, fallback = null) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? fallback : process.argv[at + 1];
};

/**
 * Tables worth trying.
 *
 * PostgREST exposes no catalogue, so there is no way to ask "what tables do
 * you have" over this connection — the names have to be guessed and the
 * misses reported. The first five are the ones Jawadur confirmed are in the
 * old project; the rest are kept in case a table was missed off the list, and
 * a `--table` argument covers anything neither found.
 */
const CANDIDATES = [
  // The old VFA project, as listed in its Table Editor.
  "seasons",
  "tournaments",
  "teams",
  "matches",
  "hall_of_fame",

  "competitions",
  "stages",
  "groups",
  "rounds",
  "gameweeks",
  "weeks",
  "clubs",
  "players",
  "managers",
  "fixtures",
  "results",
  "games",
  "match_legs",
  "legs",
  "standings",
  "tables",
  "league_table",
  "player_match_stats",
  "player_stats",
  "scorers",
  "goals",
  "awards",
  "season_awards",
  "honours",
  "champions",
  "news",
  "posts",
];

const only = arg("table");
const sampleRows = Number(arg("rows", "1"));
const tables = only ? [only] : CANDIDATES;

console.log(`Reading ${LEGACY_SUPABASE_URL}\n`);

const found = [];
const missing = [];
const refused = [];

for (const table of tables) {
  const { count, error } = await db
    .from(table)
    .select("*", { count: "exact", head: true });

  if (error) {
    // "does not exist" is a miss; anything else is the database declining,
    // which is a different problem and worth separating.
    if (/does not exist|not find the table|schema cache/i.test(error.message)) {
      missing.push(table);
    } else {
      refused.push({ table, why: error.message });
    }
    continue;
  }
  found.push({ table, count: count ?? 0 });
}

if (found.length === 0) {
  console.log("No table answered.\n");
  if (refused.length > 0) {
    console.log("Refused:");
    for (const row of refused) console.log(`  ${row.table} — ${row.why}`);
    console.log(
      "\nThat usually means row-level security is on and the key cannot read." +
        "\nSee docs/archive-import.md §9 for which key to use.",
    );
  } else {
    console.log(
      "None of the guessed names exist. Pass one you know:" +
        "\n  node scripts/legacy-inspect.mjs --table <name>",
    );
  }
  process.exit(1);
}

console.log("Tables that answered:\n");
for (const row of found) {
  console.log(`  ${row.table.padEnd(22)} ${String(row.count).padStart(6)} rows`);
}

if (refused.length > 0) {
  console.log("\nRefused (the key could not read these):");
  for (const row of refused) console.log(`  ${row.table} — ${row.why}`);
}

console.log("\n─── one row from each, so the columns are visible ───\n");

for (const row of found) {
  if (row.count === 0) {
    console.log(`${row.table}: empty\n`);
    continue;
  }

  const { data, error } = await db.from(row.table).select("*").limit(sampleRows);
  if (error) {
    console.log(`${row.table}: could not read — ${error.message}\n`);
    continue;
  }

  console.log(`${row.table} — columns: ${Object.keys(data[0] ?? {}).join(", ")}`);
  for (const sample of data ?? []) {
    console.log(`  ${JSON.stringify(sample)}`);
  }
  console.log("");
}

console.log(
  `${found.length} tables readable, ${missing.length} of the guessed names absent.\n` +
    `Nothing was written. Next step is a mapping, in docs/archive-import.md §8.`,
);
