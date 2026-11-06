/**
 * An in-process Postgres for proving migrations, with no Docker and no network.
 *
 * PGlite is Postgres compiled to WASM. `freshDb()` boots one, applies
 * `supabase-stub.sql` (the parts of Supabase the migrations assume: roles,
 * `auth`, `storage`, `extensions`), then every `supabase/migrations/*.sql` in
 * filename order, each in its own transaction exactly as
 * `scripts/db-migrate.mjs` does. Nothing here ever connects to Supabase.
 *
 * The migrated database is built once per test file (module scope) and every
 * `freshDb()` call returns an independent clone of it, so tests cannot leak
 * rows into each other and only pay the migration cost once.
 *
 * Data migrations: see SEED_BEFORE and SKIP below.
 */
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const migrationsDir = `${root}supabase/migrations`;
const seedDir = `${root}test/db/seed-before`;
const stubFile = `${root}test/db/supabase-stub.sql`;

/*
  Migrations that are not applied in the harness. Each entry needs a reason,
  and is only allowed when the schema still ends up the same as production's.

  Empty: every migration applies. The one data migration that cannot run on an
  empty database (0029, which raises 'no Season 8') is seeded instead — see
  test/db/seed-before/0029_the_transfer_window.sql — because skipping it would
  also lose the functions it defines.
*/
const SKIP: ReadonlySet<string> = new Set<string>([]);

/*
  Seeds live at test/db/seed-before/<migration file name>. A seed runs in its
  own committed transaction immediately before its migration, so a `set local
  role` inside it cannot leak into the migration's DDL.
*/
function seedFor(file: string): string | null {
  const path = `${seedDir}/${file}`;
  return existsSync(path) ? readFileSync(path, "utf8") : null;
}

export type MigrationTiming = { file: string; ms: number; seeded: boolean };

/** How long the last template build took, per migration. For the report. */
export const timings: { bootMs: number; totalMs: number; migrations: MigrationTiming[] } = {
  bootMs: 0,
  totalMs: 0,
  migrations: [],
};

async function applyFile(db: PGlite, label: string, sql: string): Promise<void> {
  await db.exec("begin");
  try {
    await db.exec(sql);
    await db.exec("commit");
  } catch (error) {
    await db.exec("rollback");
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${label}: ${message}`, { cause: error });
  }
}

async function buildTemplate(through?: string): Promise<PGlite> {
  const started = performance.now();
  const db = await PGlite.create({ extensions: { pg_trgm, unaccent } });
  const timed: MigrationTiming[] = [];
  const bootMs = performance.now() - started;

  await applyFile(db, "supabase-stub.sql", readFileSync(stubFile, "utf8"));

  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .filter((f) => through === undefined || f <= through)
    .sort();

  for (const file of files) {
    if (SKIP.has(file)) continue;
    const t = performance.now();
    const seed = seedFor(file);
    if (seed !== null) await applyFile(db, `seed-before/${file}`, seed);
    await applyFile(db, file, readFileSync(`${migrationsDir}/${file}`, "utf8"));
    timed.push({ file, ms: performance.now() - t, seeded: seed !== null });
  }

  // Only the full build is the one the report describes.
  if (through === undefined) {
    timings.bootMs = bootMs;
    timings.migrations = timed;
    timings.totalMs = performance.now() - started;
  }
  return db;
}

/**
 * A database migrated only up to and including `file` (a migration file
 * name), for proving what a later migration changes: build the state the
 * production database is in, then apply the new file with `applyMigration`.
 * Not cached: each call pays the migration cost.
 */
export function migratedThrough(file: string): Promise<PGlite> {
  if (!existsSync(`${migrationsDir}/${file}`)) {
    return Promise.reject(new Error(`no migration called ${file}`));
  }
  return buildTemplate(file);
}

/** Apply one migration file to `db` the way the runner does: one transaction. */
export async function applyMigration(db: PGlite, file: string): Promise<void> {
  await applyFile(db, file, readFileSync(`${migrationsDir}/${file}`, "utf8"));
}

let template: Promise<PGlite> | null = null;

/**
 * A database with every migration applied, independent of every other one this
 * returns. Connected as the superuser `postgres`, the same as the migration
 * runner; use `as()` to act as a PostgREST role.
 */
export async function freshDb(): Promise<PGlite> {
  template ??= buildTemplate();
  const migrated = await template;
  // clone() is typed as the interface, but it is a full PGlite instance.
  return (await migrated.clone()) as PGlite;
}

export type Who = {
  role: "anon" | "authenticated" | "service_role";
  /** The JWT `sub`: what `auth.uid()` returns. */
  sub?: string;
};

const ROLES = new Set<Who["role"]>(["anon", "authenticated", "service_role"]);

/**
 * Run `fn` the way PostgREST runs a request: in one transaction, with
 * `set local role <role>` and the JWT claims set locally, so RLS, grants and
 * `auth.uid()` all apply. Commits if `fn` resolves, rolls back and rethrows if
 * it rejects.
 *
 * `fn` should query through `db` (it is also passed in for convenience).
 */
export async function as<T>(
  db: PGlite,
  who: Who,
  fn: (db: PGlite) => Promise<T>,
): Promise<T> {
  if (!ROLES.has(who.role)) throw new Error(`unknown role ${String(who.role)}`);

  await db.exec("begin");
  try {
    // A role name is an identifier and cannot be a bind parameter; it is
    // checked against the three above.
    await db.exec(`set local role ${who.role}`);
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [who.sub ?? ""]);
    await db.query("select set_config('request.jwt.claim.role', $1, true)", [who.role]);
    const result = await fn(db);
    await db.exec("commit");
    return result;
  } catch (error) {
    await db.exec("rollback");
    throw error;
  }
}

export type ProfileOptions = {
  role: "admin" | "manager";
  isOwner?: boolean;
  isSuperAdmin?: boolean;
  displayName?: string;
};

/**
 * An `auth.users` row and its profile (plus a `managers` row for a manager),
 * written as the superuser (as Supabase's
 * auth service would). Returns the user id, which is what `as(..., { sub })`
 * takes. Only one owner may exist per database (profiles_single_owner).
 */
export async function makeProfile(db: PGlite, options: ProfileOptions): Promise<string> {
  const id = randomUUID();
  await db.query("insert into auth.users (id, email) values ($1, $2)", [
    id,
    `${id}@test.invalid`,
  ]);
  await db.query(
    `insert into profiles (id, role, display_name, is_owner, is_super_admin)
     values ($1, $2, $3, $4, $5)`,
    [
      id,
      options.role,
      options.displayName ?? `Test ${options.role}`,
      options.isOwner ?? false,
      options.isSuperAdmin ?? false,
    ],
  );
  // A manager is a `managers` row too, so current_manager_id() resolves.
  if (options.role === "manager") {
    await db.query("insert into managers (profile_id, name) values ($1, $2)", [
      id,
      options.displayName ?? "Test manager",
    ]);
  }
  return id;
}

/** Grant one admin capability (an `admin_capability` enum value). */
export async function grantCapability(
  db: PGlite,
  profileId: string,
  capability: string,
): Promise<void> {
  await db.query(
    "insert into admin_capabilities (profile_id, capability) values ($1, $2::admin_capability)",
    [profileId, capability],
  );
}
