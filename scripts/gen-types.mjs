/**
 * Generate src/lib/database.types.ts by introspecting a database.
 *
 * `npx supabase gen types` needs Docker (it runs pg-meta in a container) and this
 * machine has none, so we introspect directly over SUPABASE_DB_URL with `pg` and
 * emit the same shape supabase-js expects: Row / Insert / Update / Relationships
 * per table, plus Enums, Views, Functions and the Constants export.
 *
 *   npm run db:types                 # the live database (SUPABASE_DB_URL)
 *   node scripts/gen-types.mjs --pglite   # an in-memory PGlite with every migration
 *                                         # applied (test/db/harness.ts); never
 *                                         # connects to Supabase
 *
 * Re-run after every migration. See docs/audit/14-build-execution-plan.md §0.2.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { loadEnv, requireEnv } from "./lib/env.mjs";

const USE_PGLITE = process.argv.includes("--pglite");

const OUT = fileURLToPath(new URL("../src/lib/database.types.ts", import.meta.url));

/**
 * One way to run the catalog queries, whichever database is behind it.
 * Returns `{ client, close }` where `client.query(sql)` resolves to `{ rows }`.
 */
async function connect() {
  if (USE_PGLITE) {
    // The harness is TypeScript; Node strips the types on import. It applies the
    // Supabase stub and every migration in memory.
    const { freshDb } = await import(
      new URL("../test/db/harness.ts", import.meta.url).href
    );
    const db = await freshDb();
    return { client: db, close: () => db.close() };
  }
  loadEnv();
  const { SUPABASE_DB_URL } = requireEnv("SUPABASE_DB_URL");
  const client = new pg.Client({
    connectionString: SUPABASE_DB_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  return { client, close: () => client.end() };
}

/** Postgres type → TypeScript type. Anything unknown falls back to Json. */
const SCALARS = {
  uuid: "string", text: "string", varchar: "string", bpchar: "string", name: "string",
  citext: "string", inet: "string", cidr: "string", macaddr: "string", xml: "string",
  int2: "number", int4: "number", int8: "number", float4: "number", float8: "number",
  numeric: "number", money: "number", oid: "number",
  bool: "boolean",
  json: "Json", jsonb: "Json",
  date: "string", time: "string", timetz: "string",
  timestamp: "string", timestamptz: "string", interval: "string",
  bytea: "string",
};

function tsType(udt, enums) {
  if (udt.startsWith("_")) {
    const inner = udt.slice(1);
    return `${tsType(inner, enums)}[]`;
  }
  if (enums.has(udt)) return `Database["public"]["Enums"]["${udt}"]`;
  return SCALARS[udt] ?? "Json";
}

const quoteKey = (name) => (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : `"${name}"`);

/**
 * What the catalogue cannot say: pg_proc has no per-argument or per-column
 * nullability, so a function that takes or returns null says so here. Keyed by
 * function name. `args`: arguments that accept null. `columns`: TABLE(...)
 * return columns that can be null. `nullable: true`: the scalar result can be.
 * Re-check this map whenever a migration adds or changes a function.
 */
const NULLABLE = {
  transfer_player: { args: ["p_to_team"] }, // null releases the player
  current_manager_id: { nullable: true }, // null for anyone who is not a manager
  club_at_match: { nullable: true }, // a player with no club at that match
  find_players: { columns: ["disambiguator", "team_id"] },
  stage_level_rows: { columns: ["group_id"] }, // null for a league with no groups
};

/**
 * TypeScript Args/Returns for one pg_proc row.
 *
 * - IN/INOUT/VARIADIC arguments become Args; the last `n_defaults` of them are
 *   optional (`name?:`), as PostgREST lets callers omit a defaulted argument.
 * - OUT / TABLE columns become the row type; SETOF / TABLE returns an array.
 * - A composite return of a table or view uses that relation's Row.
 * - void returns undefined.
 */
function describeFunction(fn, enums, relations) {
  const names = fn.arg_names ?? [];
  const modes = fn.arg_modes ?? [];
  const udts = fn.arg_udts ?? [];

  const inputs = [];
  const outputs = [];
  udts.forEach((udt, i) => {
    const mode = modes[i] ?? "i";
    const name = names[i] || `arg${i + 1}`;
    if (mode === "o" || mode === "t") outputs.push({ name, udt });
    else inputs.push({ name, udt });
  });

  const nullable = NULLABLE[fn.name] ?? {};
  const firstOptional = inputs.length - fn.n_defaults;
  const args = inputs.map(
    (a, i) =>
      `${quoteKey(a.name)}${i >= firstOptional ? "?" : ""}: ${tsType(a.udt, enums)}${
        nullable.args?.includes(a.name) ? " | null" : ""
      }`,
  );

  let returns;
  if (outputs.length > 0) {
    // TABLE(...) or OUT parameters.
    const row = `{ ${outputs.map((o) => `${quoteKey(o.name)}: ${tsType(o.udt, enums)}${nullable.columns?.includes(o.name) ? " | null" : ""}`).join("; ")} }`;
    returns = fn.returns_set ? `${row}[]` : row;
  } else if (fn.ret_udt === "void") {
    returns = "undefined";
  } else {
    let base;
    if (fn.ret_relation && relations.has(fn.ret_relation)) {
      const bucket = relations.get(fn.ret_relation).kind === "r" ? "Tables" : "Views";
      base = `Database["public"]["${bucket}"]["${fn.ret_relation}"]["Row"]`;
    } else {
      base = tsType(fn.ret_udt, enums);
    }
    if (nullable.nullable) base = `${base} | null`;
    returns = fn.returns_set ? `${nullable.nullable ? `(${base})` : base}[]` : base;
  }

  return {
    args: args.length === 0 ? "Record<PropertyKey, never>" : `{ ${args.join("; ")} }`,
    returns,
  };
}

async function main() {
  const { client, close } = await connect();
  try {
    await generate(client);
  } finally {
    await close();
  }
}

async function generate(client) {

  // --- enums ---------------------------------------------------------------
  const { rows: enumRows } = await client.query(`
    select t.typname as name, e.enumlabel as label
    from pg_type t
    join pg_enum e on e.enumtypid = t.oid
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public'
    order by t.typname, e.enumsortorder
  `);
  const enums = new Map();
  for (const r of enumRows) {
    if (!enums.has(r.name)) enums.set(r.name, []);
    enums.get(r.name).push(r.label);
  }

  // --- tables, views and their columns -------------------------------------
  const { rows: colRows } = await client.query(`
    select c.relname                        as table_name,
           c.relkind                        as kind,          -- r = table, v = view, m = matview
           a.attname                        as column_name,
           a.attnum                         as position,
           not a.attnotnull                 as nullable,
           format_type(a.atttypid, null)    as formatted,
           t.typname                        as udt,
           pg_get_expr(d.adbin, d.adrelid) is not null as has_default,
           a.attidentity <> ''              as is_identity,
           a.attgenerated <> ''             as is_generated
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    join pg_type t on t.oid = a.atttypid
    left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
    where n.nspname = 'public' and c.relkind in ('r', 'v', 'm')
    order by c.relname, a.attnum
  `);

  const relations = new Map();
  for (const r of colRows) {
    if (!relations.has(r.table_name)) {
      relations.set(r.table_name, { kind: r.kind, columns: [] });
    }
    relations.get(r.table_name).columns.push(r);
  }

  // --- foreign keys → Relationships ----------------------------------------
  const { rows: fkRows } = await client.query(`
    select con.conname as name,
           cl.relname  as table_name,
           fcl.relname as ref_table,
           (select array_agg(att.attname::text order by u.ord)
              from unnest(con.conkey) with ordinality u(attnum, ord)
              join pg_attribute att on att.attrelid = con.conrelid and att.attnum = u.attnum
           ) as columns,
           (select array_agg(att.attname::text order by u.ord)
              from unnest(con.confkey) with ordinality u(attnum, ord)
              join pg_attribute att on att.attrelid = con.confrelid and att.attnum = u.attnum
           ) as ref_columns,
           exists (
             select 1 from pg_constraint uq
             where uq.conrelid = con.conrelid
               and uq.contype in ('u', 'p')
               and uq.conkey @> con.conkey and con.conkey @> uq.conkey
           ) as one_to_one
    from pg_constraint con
    join pg_class cl on cl.oid = con.conrelid
    join pg_class fcl on fcl.oid = con.confrelid
    join pg_namespace n on n.oid = cl.relnamespace
    where con.contype = 'f' and n.nspname = 'public'
    order by cl.relname, con.conname
  `);

  const fks = new Map();
  for (const r of fkRows) {
    if (!fks.has(r.table_name)) fks.set(r.table_name, []);
    fks.get(r.table_name).push(r);
  }

  // --- callable functions (trigger functions are not RPC-able) -------------
  // Read structurally from pg_proc rather than parsing pg_get_function_arguments:
  // argument names/modes/types, how many trailing inputs have defaults, and the
  // return type (scalar, SETOF, composite, or TABLE(...) as OUT columns).
  const { rows: fnRows } = await client.query(`
    select p.oid::int                       as oid,
           p.proname                        as name,
           p.pronargdefaults                as n_defaults,
           p.proretset                      as returns_set,
           rt.typname                       as ret_udt,
           rt.typtype                       as ret_kind,
           (select c.relname from pg_class c where c.oid = rt.typrelid and rt.typtype = 'c')
                                            as ret_relation,
           p.proargnames::text[]            as arg_names,
           p.proargmodes::text[]            as arg_modes,
           (select array_agg(t.typname::text order by u.ord)
              from unnest(coalesce(p.proallargtypes, p.proargtypes::oid[]))
                   with ordinality u(oid, ord)
              join pg_type t on t.oid = u.oid)
                                            as arg_udts
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    join pg_type rt on rt.oid = p.prorettype
    where n.nspname = 'public'
      and p.prokind = 'f'
      and rt.typname <> 'trigger'
    order by p.proname, p.oid
  `);

  // --- emit ----------------------------------------------------------------
  const out = [];
  out.push(`// Generated by scripts/gen-types.mjs — do not edit by hand.`);
  out.push(`// Regenerate after every migration:  npm run db:types`);
  out.push(``);
  out.push(`export type Json =`);
  out.push(`  | string`);
  out.push(`  | number`);
  out.push(`  | boolean`);
  out.push(`  | null`);
  out.push(`  | { [key: string]: Json | undefined }`);
  out.push(`  | Json[]`);
  out.push(``);
  out.push(`export type Database = {`);
  out.push(`  public: {`);

  const tableNames = [...relations.keys()].filter((n) => relations.get(n).kind === "r").sort();
  const viewNames = [...relations.keys()].filter((n) => relations.get(n).kind !== "r").sort();

  const emitRelationships = (name, indent) => {
    const list = fks.get(name) ?? [];
    if (list.length === 0) return `${indent}Relationships: []`;
    const items = list.map((fk) =>
      [
        `${indent}  {`,
        `${indent}    foreignKeyName: "${fk.name}"`,
        `${indent}    columns: [${fk.columns.map((c) => `"${c}"`).join(", ")}]`,
        `${indent}    isOneToOne: ${fk.one_to_one}`,
        `${indent}    referencedRelation: "${fk.ref_table}"`,
        `${indent}    referencedColumns: [${fk.ref_columns.map((c) => `"${c}"`).join(", ")}]`,
        `${indent}  },`,
      ].join("\n"),
    );
    return `${indent}Relationships: [\n${items.join("\n")}\n${indent}]`;
  };

  out.push(`    Tables: {`);
  for (const name of tableNames) {
    const { columns } = relations.get(name);
    out.push(`      ${quoteKey(name)}: {`);

    out.push(`        Row: {`);
    for (const c of columns) {
      out.push(`          ${quoteKey(c.column_name)}: ${tsType(c.udt, enums)}${c.nullable ? " | null" : ""}`);
    }
    out.push(`        }`);

    out.push(`        Insert: {`);
    for (const c of columns) {
      // A STORED generated column cannot be written at all.
      if (c.is_generated) continue;
      const optional = c.nullable || c.has_default || c.is_identity;
      out.push(`          ${quoteKey(c.column_name)}${optional ? "?" : ""}: ${tsType(c.udt, enums)}${c.nullable ? " | null" : ""}`);
    }
    out.push(`        }`);

    out.push(`        Update: {`);
    for (const c of columns) {
      if (c.is_generated) continue;
      out.push(`          ${quoteKey(c.column_name)}?: ${tsType(c.udt, enums)}${c.nullable ? " | null" : ""}`);
    }
    out.push(`        }`);

    out.push(emitRelationships(name, "        "));
    out.push(`      }`);
  }
  out.push(`    }`);

  out.push(`    Views: {`);
  if (viewNames.length === 0) {
    out.push(`      [_ in never]: never`);
  } else {
    for (const name of viewNames) {
      const { columns } = relations.get(name);
      out.push(`      ${quoteKey(name)}: {`);
      out.push(`        Row: {`);
      for (const c of columns) {
        // View columns are always nullable as far as Postgres is concerned.
        out.push(`          ${quoteKey(c.column_name)}: ${tsType(c.udt, enums)} | null`);
      }
      out.push(`        }`);
      out.push(`        Relationships: []`);
      out.push(`      }`);
    }
  }
  out.push(`    }`);

  out.push(`    Functions: {`);
  if (fnRows.length === 0) {
    out.push(`      [_ in never]: never`);
  } else {
    for (const fn of fnRows) {
      const sig = describeFunction(fn, enums, relations);
      out.push(`      ${quoteKey(fn.name)}: {`);
      out.push(`        Args: ${sig.args}`);
      out.push(`        Returns: ${sig.returns}`);
      out.push(`      }`);
    }
  }
  out.push(`    }`);

  out.push(`    Enums: {`);
  for (const [name, labels] of [...enums.entries()].sort()) {
    out.push(`      ${quoteKey(name)}: ${labels.map((l) => `"${l}"`).join(" | ")}`);
  }
  out.push(`    }`);

  out.push(`    CompositeTypes: {`);
  out.push(`      [_ in never]: never`);
  out.push(`    }`);
  out.push(`  }`);
  out.push(`}`);
  out.push(``);
  out.push(HELPERS);
  out.push(``);
  out.push(`export const Constants = {`);
  out.push(`  public: {`);
  out.push(`    Enums: {`);
  for (const [name, labels] of [...enums.entries()].sort()) {
    out.push(`      ${quoteKey(name)}: [${labels.map((l) => `"${l}"`).join(", ")}],`);
  }
  out.push(`    },`);
  out.push(`  },`);
  out.push(`} as const`);
  out.push(``);

  writeFileSync(OUT, out.join("\n"), "utf8");
  console.log(
    `database.types.ts written — ${tableNames.length} tables, ${viewNames.length} views, ` +
      `${enums.size} enums, ${fnRows.length} functions`,
  );
}

// The generic helpers supabase-js users import (Tables<>, TablesInsert<>, …).
// Static boilerplate, kept verbatim so the file stays drop-in compatible.
const HELPERS = `type DefaultSchema = Database["public"]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends { Row: infer R }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends { Insert: infer I }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends { Update: infer U }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof Database },
  EnumName extends DefaultSchemaEnumNameOrOptions extends { schema: keyof Database }
    ? keyof Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never`;

main().catch((error) => {
  console.error(error.message ?? error);
  process.exitCode = 1;
});
