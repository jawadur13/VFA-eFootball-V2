/**
 * Apply SQL migrations to the Supabase Postgres database.
 *
 * No Docker and no Supabase CLI login required — connects directly with `pg`
 * over SUPABASE_DB_URL. Each file runs inside its own transaction and is
 * recorded in `public.schema_migrations`, so re-running only applies new files.
 *
 *   node scripts/db-migrate.mjs            apply pending migrations
 *   node scripts/db-migrate.mjs --status   list applied / pending, change nothing
 *
 * See docs/audit/14-build-execution-plan.md §0.2.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { loadEnv, requireEnv } from "./lib/env.mjs";

loadEnv();
const { SUPABASE_DB_URL } = requireEnv("SUPABASE_DB_URL");

const statusOnly = process.argv.includes("--status");
const dir = fileURLToPath(new URL("../supabase/migrations", import.meta.url));

const files = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const sha = (text) => createHash("sha256").update(text).digest("hex").slice(0, 12);

const client = new pg.Client({
  connectionString: SUPABASE_DB_URL,
  // Supabase requires TLS; its pooler presents a certificate Node does not
  // chain by default, so verification is relaxed for this admin-only script.
  ssl: { rejectUnauthorized: false },
});

async function main() {
  await client.connect();

  await client.query(`
    create table if not exists public.schema_migrations (
      name       text primary key,
      checksum   text not null,
      applied_at timestamptz not null default now()
    );
  `);

  const { rows } = await client.query(
    "select name, checksum from public.schema_migrations",
  );
  const applied = new Map(rows.map((r) => [r.name, r.checksum]));

  const pending = [];
  for (const name of files) {
    const sql = readFileSync(`${dir}/${name}`, "utf8");
    const checksum = sha(sql);
    const previous = applied.get(name);

    if (previous === undefined) {
      pending.push({ name, sql, checksum });
    } else if (previous !== checksum) {
      console.warn(
        `!  ${name} changed since it was applied (${previous} → ${checksum}). ` +
          `Migrations are immutable once applied — add a new file instead.`,
      );
    }
  }

  if (statusOnly) {
    for (const name of files) {
      console.log(`${applied.has(name) ? "applied" : "PENDING"}  ${name}`);
    }
    console.log(`\n${pending.length} pending, ${applied.size} applied.`);
    return;
  }

  if (pending.length === 0) {
    console.log("0 pending — database is up to date.");
    return;
  }

  for (const { name, sql, checksum } of pending) {
    process.stdout.write(`applying ${name} … `);
    try {
      await client.query("begin");
      await client.query(sql);
      await client.query(
        "insert into public.schema_migrations (name, checksum) values ($1, $2)",
        [name, checksum],
      );
      await client.query("commit");
      console.log("ok");
    } catch (error) {
      await client.query("rollback");
      console.log("FAILED");
      console.error(`\n${name}: ${error.message}`);
      if (error.position) {
        const upto = sql.slice(0, Number(error.position));
        console.error(`  at line ${upto.split("\n").length}`);
      }
      process.exitCode = 1;
      return;
    }
  }

  console.log(`\n${pending.length} migration(s) applied.`);
}

main()
  .catch((error) => {
    console.error(error.message ?? error);
    process.exitCode = 1;
  })
  .finally(() => client.end());
