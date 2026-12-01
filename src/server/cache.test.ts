import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { TAGS_FOR_TABLE, TAG, isTableName, tagsForTables } from "./cache";

/**
 * Cache invalidation is the kind of thing that is correct on the day it is
 * written and quietly wrong three features later: someone adds an action, or
 * an action starts writing a new table, and a public page serves yesterday's
 * data with nothing failing.
 *
 * These are not unit tests of behaviour — they are invariants over the source,
 * which is where that particular mistake lives.
 */

const APP = join(process.cwd(), "src", "app");

/** Tables no public page reads, so a write to them expires nothing. */
// Auction tables are read live (never cached), so nothing public goes stale when they change.
const PRIVATE_TABLES = new Set(["audit_log", "profiles", "admin_capabilities", "auctions", "auction_lots"]);

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (entry.endsWith(".ts") || entry.endsWith(".tsx")) out.push(full);
  }
  return out;
}

/** Every module that declares server actions. */
const actionModules = walk(APP)
  .map((path) => ({ path, source: readFileSync(path, "utf8") }))
  .filter(({ source }) => source.startsWith('"use server"'));

describe("server action modules", () => {
  it("finds the action modules at all", () => {
    // A rename that silently emptied this list would make every test below
    // pass by vacuum.
    expect(actionModules.length).toBeGreaterThan(10);
  });

  it("expire cache tags wherever they revalidate a path", () => {
    // Accounts and permissions are admin-only data — no public page reads
    // them, so an action touching only those has nothing to expire.
    const missing = actionModules
      .filter(({ source }) => {
        if (!source.includes("revalidatePath(") || source.includes("expire(")) return false;
        const tables = [...source.matchAll(/\.from\("([a-z_]+)"\)/g)].map((m) => m[1]);
        return tables.some((table) => !PRIVATE_TABLES.has(table));
      })
      .map(({ path }) => path.replace(process.cwd(), ""));

    expect(missing).toEqual([]);
  });

  it("only write tables the tag map knows about", () => {
    const unknown = new Set<string>();

    for (const { source } of actionModules) {
      for (const match of source.matchAll(/\.from\("([a-z_]+)"\)/g)) {
        const table = match[1];
        if (PRIVATE_TABLES.has(table)) continue;
        if (!(table in TAGS_FOR_TABLE)) unknown.add(table);
      }
    }

    expect([...unknown]).toEqual([]);
  });
});

describe("the tag map", () => {
  it("only points at real tags", () => {
    const known = new Set<string>(Object.values(TAG));
    const bad = Object.entries(TAGS_FOR_TABLE).flatMap(([table, tags]) =>
      tags.filter((tag) => !known.has(tag)).map((tag) => `${table} → ${tag}`),
    );
    expect(bad).toEqual([]);
  });

  it("expires the standings and the leaderboards when a result changes", () => {
    // The one that matters most: entering a score moves three surfaces, and
    // remembering only "matches" is the easy mistake.
    expect(TAGS_FOR_TABLE.matches).toContain(TAG.matches);
    expect(TAGS_FOR_TABLE.matches).toContain(TAG.standings);
    expect(TAGS_FOR_TABLE.matches).toContain(TAG.stats);
  });

  it("expires the club pages when a player moves", () => {
    expect(TAGS_FOR_TABLE.players).toContain(TAG.teams);
  });

  it("gives each tag once for a set of tables", () => {
    expect(tagsForTables(["matches", "player_match_stats"]).sort()).toEqual([TAG.matches, TAG.standings, TAG.stats].sort());
    expect(tagsForTables([])).toEqual([]);
  });

  it("knows a table name only when the map has it", () => {
    expect(isTableName("matches")).toBe(true);
    expect(isTableName("audit_log")).toBe(false);
    expect(isTableName("constructor")).toBe(false);
    expect(isTableName("__proto__")).toBe(false);
    expect(isTableName(42)).toBe(false);
  });
});

describe("the public read layer", () => {
  const PUBLIC = join(process.cwd(), "src", "server", "public");
  const readModules = readdirSync(PUBLIC).map((file) => ({
    file,
    source: readFileSync(join(PUBLIC, file), "utf8"),
  }));

  it("caches and tags every exported read", () => {
    const untagged: string[] = [];

    for (const { file, source } of readModules) {
      const exported = source.match(/^export async function \w+/gm) ?? [];
      const cached = source.match(/"use cache";/g) ?? [];
      const tagged = source.match(/cacheTag\(/g) ?? [];

      // listSwitchableSeasons composes cached reads rather than querying, so
      // one uncached export per module is allowed — more than that is a miss.
      if (exported.length - cached.length > 1) untagged.push(`${file}: ${exported.length} exports, ${cached.length} cached`);
      if (cached.length !== tagged.length) untagged.push(`${file}: ${cached.length} cached, ${tagged.length} tagged`);
    }

    expect(untagged).toEqual([]);
  });
});
