/**
 * Refresh the live site after a script wrote to the database.
 *
 *   node scripts/refresh-cache.mjs matches player_match_stats
 *
 * Names the tables that were written; the site expires every cache that reads
 * them (the TAGS_FOR_TABLE map in src/server/cache.ts), the same as an admin
 * save. Needs REVALIDATE_URL and REVALIDATE_SECRET in .env.local.
 */
import { loadEnv } from "./lib/env.mjs";
import { refreshCache } from "./lib/refresh-cache.mjs";

loadEnv();

const tables = process.argv.slice(2);
if (tables.length === 0) {
  console.error("Usage: node scripts/refresh-cache.mjs <table> [<table> ...]");
  process.exit(1);
}

try {
  const tags = await refreshCache(tables);
  console.log(`Refreshed: ${tags.join(", ")}`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
