/**
 * Player of the week and player of the tournament, for the demo season.
 *
 *   node scripts/seed-awards.mjs
 *   node scripts/seed-awards.mjs --dry-run
 *   node scripts/seed-awards.mjs --force     overwrite what is already chosen
 *
 * The same standing as `seed-motm.mjs`: demo data for the live season only, so
 * there is something to look at before anybody has picked anything. Seasons
 * 01–07 stay empty — nobody recorded these at the time, and a plausible
 * invention reads as a record rather than as a guess.
 *
 * How it picks, both awards the same way: the player with the most goals over
 * the Gameweek or the competition, ties broken by assists and then by name.
 * That is the obvious answer and is exactly what the admin screen offers as
 * its first suggestion — which is the point. A real pick is a judgment, and
 * this is only here so the pages are not empty.
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";

loadEnv();
assertSafeTarget({ readOnly: ["--dry-run"] });

const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);

const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

const dryRun = process.argv.includes("--dry-run");
const force = process.argv.includes("--force");

const { data: season } = await db
  .from("seasons")
  .select("id, name")
  .eq("status", "active")
  .maybeSingle();

if (!season) {
  console.error("No active season.");
  process.exit(1);
}

const [{ data: matches }, { data: stats }, { data: existing }] = await Promise.all([
  db
    .from("matches")
    .select("id, gameweek_id, competition_id, status, competitions!inner(season_id)")
    .eq("competitions.season_id", season.id)
    .eq("status", "played"),
  db
    .from("player_match_stats")
    .select(
      "player_id, match_id, competition_id, goals, assists, players(name), competitions!inner(season_id)",
    )
    .eq("competitions.season_id", season.id),
  db.from("player_awards").select("id, gameweek_id, competition_id"),
]);

const gameweekOf = new Map((matches ?? []).map((m) => [m.id, m.gameweek_id]));

/** Goals and assists per player, per bucket. */
function tally(keyOf) {
  const buckets = new Map();
  for (const row of stats ?? []) {
    const key = keyOf(row);
    if (!key) continue;
    const bucket = buckets.get(key) ?? new Map();
    const current = bucket.get(row.player_id) ?? {
      name: row.players?.name ?? "?",
      goals: 0,
      assists: 0,
    };
    current.goals += row.goals;
    current.assists += row.assists;
    bucket.set(row.player_id, current);
    buckets.set(key, bucket);
  }
  return buckets;
}

const best = (bucket) =>
  [...bucket.entries()].sort(
    ([, a], [, b]) =>
      b.goals - a.goals || b.assists - a.assists || a.name.localeCompare(b.name),
  )[0] ?? null;

async function fill(kind, column, buckets, label) {
  let filled = 0;

  for (const [parentId, bucket] of buckets) {
    const already = (existing ?? []).find((row) => row[column] === parentId);
    if (already && !force) continue;

    const top = best(bucket);
    if (!top) continue;
    const [playerId, row] = top;

    const why = [
      row.goals > 0 ? `${row.goals}G` : null,
      row.assists > 0 ? `${row.assists}A` : null,
    ]
      .filter(Boolean)
      .join(" · ");

    if (dryRun) {
      filled++;
      console.log(`  would ${label} ${row.name.padEnd(24)} ${why}`);
      continue;
    }

    const payload = {
      kind,
      gameweek_id: column === "gameweek_id" ? parentId : null,
      competition_id: column === "competition_id" ? parentId : null,
      player_id: playerId,
      subject_name: row.name,
      note: why || null,
    };

    const { error } = already
      ? await db.from("player_awards").update(payload).eq("id", already.id)
      : await db.from("player_awards").insert(payload);

    if (error) console.log(`  FAIL  ${row.name} — ${error.message}`);
    else {
      filled++;
      console.log(`  ok    ${label} ${row.name.padEnd(24)} ${why}`);
    }
  }

  return filled;
}

console.log(`\n${season.name}${dryRun ? " — dry run" : ""}\n`);

const weeks = await fill(
  "player_of_the_week",
  "gameweek_id",
  tally((row) => gameweekOf.get(row.match_id)),
  "GW",
);

const tournaments = await fill(
  "player_of_the_tournament",
  "competition_id",
  tally((row) => row.competition_id),
  "  ",
);

console.log(`\n${weeks} weeks, ${tournaments} tournaments.`);

if (!dryRun && weeks + tournaments > 0) {
  console.log(
    "\nWritten straight to the database, so the site's cache does not know:" +
      "\nrestart the dev server, or redeploy, to see them.\n",
  );
}
