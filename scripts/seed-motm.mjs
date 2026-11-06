/**
 * Man of the match for the live season's played matches.
 *
 *   node scripts/seed-motm.mjs            fill in what is missing
 *   node scripts/seed-motm.mjs --dry-run  say what it would do, change nothing
 *   node scripts/seed-motm.mjs --force    overwrite awards already chosen
 *
 * Demo data, and only for the season currently marked active. Seasons 01–07
 * are deliberately left empty: the old database never recorded these, and a
 * plausible invention would read as a record rather than as a guess.
 *
 * How it picks, in order:
 *
 *   1. The match's own top scorer, ties broken by assists then by name. If
 *      somebody scored twice, they are the obvious answer.
 *   2. Otherwise a player from the winning club, or from the home club if it
 *      was drawn — chosen by a hash of the match id, so the same match always
 *      gets the same player and a squad's whole list gets used rather than
 *      whoever happens to sort first.
 *
 * Never picks a player who has left: `players.team_id` must still be one of
 * the two clubs, which is what the database itself enforces.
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

/** Stable across runs, and unrelated to anything a person would notice. */
function hash(id) {
  let total = 0;
  for (const character of id) total = (total * 31 + character.charCodeAt(0)) % 1_000_003;
  return total;
}

const { data: season } = await db
  .from("seasons")
  .select("id, name")
  .eq("status", "active")
  .maybeSingle();

if (!season) {
  console.error("No active season — nothing to fill in.");
  process.exit(1);
}

const { data: matches, error } = await db
  .from("matches")
  .select(
    "id, home_team_id, away_team_id, home_score, away_score, winner_team_id, motm_player_id, competitions!inner(season_id, name)",
  )
  .eq("competitions.season_id", season.id)
  .eq("status", "played")
  .not("home_team_id", "is", null)
  .not("away_team_id", "is", null);

if (error) {
  console.error(error.message);
  process.exit(1);
}

const todo = (matches ?? []).filter((match) => force || !match.motm_player_id);

console.log(
  `\n${season.name}: ${matches.length} played, ${todo.length} to fill in` +
    `${force ? " (forced)" : ""}${dryRun ? " — dry run" : ""}\n`,
);

if (todo.length === 0) process.exit(0);

/** Every squad involved, in one query rather than two per match. */
const teamIds = [
  ...new Set(todo.flatMap((match) => [match.home_team_id, match.away_team_id])),
];

const { data: players } = await db
  .from("players")
  .select("id, name, team_id")
  .in("team_id", teamIds)
  .eq("status", "active")
  .order("name");

const squads = new Map();
for (const player of players ?? []) {
  const squad = squads.get(player.team_id) ?? [];
  squad.push(player);
  squads.set(player.team_id, squad);
}

const { data: stats } = await db
  .from("player_match_stats")
  .select("match_id, player_id, team_id, goals, assists, players(name)")
  .in(
    "match_id",
    todo.map((match) => match.id),
  );

const byMatch = new Map();
for (const row of stats ?? []) {
  const list = byMatch.get(row.match_id) ?? [];
  list.push(row);
  byMatch.set(row.match_id, list);
}

let filled = 0;
let skipped = 0;

for (const match of todo) {
  const scorers = (byMatch.get(match.id) ?? []).filter((row) => row.goals > 0);

  let choice = null;
  let why = "";

  if (scorers.length > 0) {
    scorers.sort(
      (a, b) =>
        b.goals - a.goals ||
        b.assists - a.assists ||
        (a.players?.name ?? "").localeCompare(b.players?.name ?? ""),
    );
    const top = scorers[0];
    choice = { id: top.player_id, name: top.players?.name ?? "?" };
    why = `${top.goals} goal${top.goals === 1 ? "" : "s"}`;
  } else {
    // Drawn matches have no winner, so the home club is the tie-break.
    const side = match.winner_team_id ?? match.home_team_id;
    const squad = squads.get(side) ?? [];
    if (squad.length > 0) {
      const player = squad[hash(match.id) % squad.length];
      choice = { id: player.id, name: player.name };
      why = match.winner_team_id ? "from the winning side" : "from the home side";
    }
  }

  if (!choice) {
    skipped++;
    console.log(`  skip  ${match.id} — neither club has an active squad`);
    continue;
  }

  if (dryRun) {
    filled++;
    console.log(`  would ${choice.name.padEnd(24)} ${why}`);
    continue;
  }

  const { error: wrote } = await db
    .from("matches")
    .update({ motm_player_id: choice.id })
    .eq("id", match.id);

  if (wrote) {
    skipped++;
    console.log(`  FAIL  ${choice.name} — ${wrote.message}`);
  } else {
    filled++;
    console.log(`  ok    ${choice.name.padEnd(24)} ${why}`);
  }
}

console.log(`\n${filled} filled in, ${skipped} skipped.`);

if (!dryRun && filled > 0) {
  console.log(
    "\nWritten straight to the database, so the site's cache does not know:" +
      "\nrestart the dev server, or redeploy, to see them.\n",
  );
}
