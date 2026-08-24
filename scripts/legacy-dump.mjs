#!/usr/bin/env node
/**
 * Copies every readable row out of the old project into files, and stops.
 *
 * **Run this before anything else, and before deleting that project.** The old
 * database is going away, so it is the only copy of seasons of VFA history
 * that exists. An import can be got wrong and run again; a source that has
 * been deleted cannot. Files first, mapping second.
 *
 * Deliberately dumb: no mapping, no cleaning, no interpretation. Whatever the
 * rows are, that is what lands on disk — because a bug in a transformation
 * written today would be discovered after the source is gone, and the raw
 * copy is the thing that makes that survivable.
 *
 * Credentials come from `.env.legacy` (gitignored), not `.env.local`.
 *
 *   node scripts/legacy-dump.mjs
 *   node scripts/legacy-dump.mjs --out legacy-data --page 1000
 */

import { createClient } from "@supabase/supabase-js";
import { mkdirSync, writeFileSync } from "node:fs";
import { loadEnv } from "./lib/env.mjs";

loadEnv("../../.env.legacy");

const { LEGACY_SUPABASE_URL, LEGACY_SUPABASE_KEY } = process.env;

if (!LEGACY_SUPABASE_URL || !LEGACY_SUPABASE_KEY) {
  console.error(`
Nothing to connect to. Create .env.legacy in the project root:

  LEGACY_SUPABASE_URL=https://<old-project-ref>.supabase.co
  LEGACY_SUPABASE_KEY=<key>
`);
  process.exit(1);
}

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? fallback : process.argv[at + 1];
};

const outDir = arg("out", "legacy-data");
/** PostgREST caps a response; anything larger has to be walked in pages. */
const pageSize = Number(arg("page", "1000"));

/** The five tables in the old VFA project, plus room for anything missed. */
const TABLES = [
  "seasons",
  "tournaments",
  "teams",
  "matches",
  "hall_of_fame",
  ...process.argv
    .filter((value, index) => process.argv[index - 1] === "--also")
    .flatMap((value) => value.split(",")),
];

const db = createClient(LEGACY_SUPABASE_URL, LEGACY_SUPABASE_KEY, {
  auth: { persistSession: false },
});

mkdirSync(outDir, { recursive: true });

console.log(`Reading ${LEGACY_SUPABASE_URL}`);
console.log(`Writing to ${outDir}/\n`);

const summary = [];
let failed = 0;

for (const table of TABLES) {
  const rows = [];
  let from = 0;

  for (;;) {
    const { data, error } = await db
      .from(table)
      .select("*")
      .range(from, from + pageSize - 1);

    if (error) {
      console.log(`FAIL  ${table.padEnd(18)} ${error.message}`);
      failed++;
      break;
    }

    rows.push(...(data ?? []));
    // A short page is the last page.
    if ((data?.length ?? 0) < pageSize) break;
    from += pageSize;
  }

  if (rows.length === 0 && failed > 0 && summary.at(-1)?.table === table) continue;

  const file = `${outDir}/${table}.json`;
  writeFileSync(file, JSON.stringify(rows, null, 2), "utf8");

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  summary.push({ table, rows: rows.length, columns });
  console.log(`OK    ${table.padEnd(18)} ${String(rows.length).padStart(6)} rows`);
  if (columns.length > 0) console.log(`      ${columns.join(", ")}`);
}

/*
  A manifest beside the data.

  Once the old project is deleted this folder is the whole record, and a
  folder of JSON with no note saying where it came from or when is a puzzle
  for whoever opens it next.
*/
writeFileSync(
  `${outDir}/manifest.json`,
  JSON.stringify(
    {
      source: LEGACY_SUPABASE_URL,
      takenAt: new Date().toISOString(),
      note: "Raw dump of the previous VFA Supabase project, before it was deleted. Unmapped and uncleaned on purpose — see docs/archive-import.md.",
      tables: summary,
    },
    null,
    2,
  ),
  "utf8",
);

const total = summary.reduce((sum, row) => sum + row.rows, 0);
console.log(`\n${total} rows across ${summary.length} tables, plus manifest.json.`);

if (failed > 0) {
  console.log(
    `\n${failed} table(s) could not be read. Do not delete the old project yet —\n` +
      `check the key can reach them, or name them with --also <table>.`,
  );
  process.exitCode = 1;
} else {
  console.log(
    `\nKeep this folder. It is the only copy once that project is gone —\n` +
      `commit it, or put it somewhere you back up.`,
  );
}
