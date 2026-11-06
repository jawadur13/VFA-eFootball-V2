/**
 * Empty the demo season, keeping the twelve real squads.
 *
 * Season 09 was seeded to have something to build against: eight placeholder
 * clubs named after real European sides, 64 invented matches, and the awards
 * and tables that came with them. All of it is fiction, and it has been sitting
 * next to seven imported seasons that are not.
 *
 * **What stays, and why it is the whole point of this script.** The twelve
 * clubs of Season 8 had their squads drafted into Season 09 in August — 338
 * `roster_memberships` against the same season row as the demo data. Deleting
 * the season would cascade those away too. So the season row survives, empty,
 * ready for the real Season 9 to be built inside it, and only what was invented
 * is removed.
 *
 * Order is forced by the foreign keys, not by preference:
 *
 *   - `matches.home_team_id` is ON DELETE RESTRICT, so a demo club cannot go
 *     while a demo match remembers it;
 *   - `player_match_stats.player_id` and `roster_memberships.player_id` are
 *     RESTRICT too, so a demo player cannot go while either still points at
 *     them.
 *
 * It writes a full export beside itself before touching anything, because this
 * is the one operation here that removes rather than adds.
 *
 *   node scripts/clear-demo.mjs           # dry run: says exactly what would go
 *   node scripts/clear-demo.mjs --apply   # does it (add --production against the live project)
 */
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { assertSafeTarget, loadEnv, requireEnv } from "./lib/env.mjs";

loadEnv();
assertSafeTarget({ optIn: ["--apply"] });
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Dry by default: nothing is deleted unless --apply is on the line.
const dry = !process.argv.includes("--apply");

/** The eight placeholders, by slug. Written out so this can only mean these. */
const DEMO_CLUBS = [
  "bayern-munich",
  "fc-barcelona",
  "inter-milan",
  "juventus",
  "liverpool",
  "manchester-city",
  "paris-saint-germain",
  "real-madrid",
];

const SEASON_NUMBER = 9;

// ---------------------------------------------------------------------------

const { data: season, error: seasonError } = await db
  .from("seasons")
  .select("id, number, name")
  .eq("number", SEASON_NUMBER)
  .maybeSingle();

if (seasonError || !season) {
  console.error(`No season ${SEASON_NUMBER}. Nothing to clear.`);
  process.exit(1);
}

const ids = (rows, key = "id") => (rows ?? []).map((row) => row[key]);
// PostgREST turns `.in("x", [])` into something that matches everything, so an
// empty list has to be caught before it is used as a filter.
const some = (list) =>
  list.length > 0 ? list : ["00000000-0000-0000-0000-000000000000"];

const { data: clubs } = await db
  .from("teams")
  .select("id, name, slug, manager_id")
  .in("slug", DEMO_CLUBS);
const clubIds = ids(clubs);

const { data: competitions } = await db
  .from("competitions")
  .select("id, name")
  .eq("season_id", season.id);
const competitionIds = ids(competitions);

const { data: stages } = await db
  .from("stages")
  .select("id")
  .in("competition_id", some(competitionIds));

const { data: gameweeks } = await db
  .from("gameweeks")
  .select("id")
  .eq("season_id", season.id);

const { data: matches } = await db
  .from("matches")
  .select("id")
  .in("competition_id", some(competitionIds));

const { data: stats } = await db
  .from("player_match_stats")
  .select("id")
  .in("competition_id", some(competitionIds));

const [{ data: weekAwards }, { data: cupAwards }] = await Promise.all([
  db
    .from("player_awards")
    .select("id")
    .in("gameweek_id", some(ids(gameweeks))),
  db.from("player_awards").select("id").in("competition_id", some(competitionIds)),
]);
const awardIds = [...new Set([...ids(weekAwards), ...ids(cupAwards)])];

const { data: demoRosters } = await db
  .from("roster_memberships")
  .select("id")
  .eq("season_id", season.id)
  .in("team_id", some(clubIds));

const { data: keptRosters } = await db
  .from("roster_memberships")
  .select("id")
  .eq("season_id", season.id)
  .not("team_id", "in", `(${some(clubIds).join(",")})`);

const { data: demoPlayers } = await db
  .from("players")
  .select("id, name")
  .in("team_id", some(clubIds));

const { data: managers } = await db
  .from("managers")
  .select("id, name, profile_id")
  .in("id", some(clubs.map((c) => c.manager_id).filter(Boolean)));

// ---------------------------------------------------------------------------

console.log(`${season.name}${dry ? "  (dry run — nothing is written)" : ""}\n`);
console.log("To remove:");
for (const [label, n] of [
  ["player awards", awardIds.length],
  ["player match stats", (stats ?? []).length],
  ["matches", (matches ?? []).length],
  ["stages", (stages ?? []).length],
  ["competitions", competitionIds.length],
  ["gameweeks", (gameweeks ?? []).length],
  ["demo roster memberships", (demoRosters ?? []).length],
  ["demo players", (demoPlayers ?? []).length],
  ["demo clubs", clubIds.length],
  ["demo managers", (managers ?? []).length],
]) {
  console.log(`  ${String(n).padStart(4)}  ${label}`);
}
console.log("\nTo keep:");
console.log(
  `  ${String((keptRosters ?? []).length).padStart(4)}  roster memberships at the real clubs`,
);
console.log(`     1  the ${season.name} row itself, emptied`);
console.log(`\n  demo clubs: ${clubs.map((c) => c.name).join(", ")}`);
console.log(
  `  demo managers: ${(managers ?? []).map((m) => m.name).join(", ") || "none"}`,
);

// --- the backup, before anything moves --------------------------------------
const [{ data: allTeams }, { data: allPlayers }, { data: allManagers }] =
  await Promise.all([
    db.from("teams").select("*"),
    db.from("players").select("*"),
    db.from("managers").select("*"),
  ]);

const backup = {
  season: { number: season.number, name: season.name },
  exported_at: new Date().toISOString(),
  note: "Written by scripts/clear-demo.mjs immediately before deleting.",
  tables: {
    competitions: competitions ?? [],
    stages: stages ?? [],
    gameweeks: gameweeks ?? [],
    matches:
      (await db.from("matches").select("*").in("competition_id", some(competitionIds)))
        .data ?? [],
    player_match_stats:
      (
        await db
          .from("player_match_stats")
          .select("*")
          .in("competition_id", some(competitionIds))
      ).data ?? [],
    standings:
      (
        await db
          .from("standings")
          .select("*")
          .in("stage_id", some(ids(stages)))
      ).data ?? [],
    competition_teams:
      (
        await db
          .from("competition_teams")
          .select("*")
          .in("competition_id", some(competitionIds))
      ).data ?? [],
    player_awards:
      (await db.from("player_awards").select("*").in("id", some(awardIds))).data ?? [],
    roster_memberships:
      (await db.from("roster_memberships").select("*").eq("season_id", season.id)).data ??
      [],
    teams: allTeams ?? [],
    players: allPlayers ?? [],
    managers: allManagers ?? [],
  },
};

/*
  Stamped, and never written by a dry run.

  The first version wrote one fixed filename before checking `--dry`, so a dry
  run *after* the real one replaced a 508 KB backup of everything that had just
  been deleted with a 0-row snapshot of the emptiness left behind. The safety
  net destroyed by the thing that was supposed to be safe.
*/
if (!dry) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const file = `season-09-before-clear-${stamp}.backup.json`;
  writeFileSync(file, JSON.stringify(backup, null, 2), "utf8");
  console.log(`\nBackup written to ${file} (gitignored).`);
} else {
  const rows = Object.values(backup.tables).reduce((n, list) => n + list.length, 0);
  console.log(`\n${rows} rows would be backed up first. A dry run writes nothing.`);
}

if (dry) {
  console.log("\nNothing was deleted. Re-run with --apply to do it.");
  process.exit(0);
}

// --- and now, in the order the foreign keys insist on -----------------------
let failures = 0;
const step = async (label, run) => {
  const { error } = await run();
  if (error) {
    failures += 1;
    console.log(`  FAILED ${label}: ${error.message}`);
  } else console.log(`  cleared ${label}`);
};

console.log("");
if (awardIds.length)
  await step("player awards", () => db.from("player_awards").delete().in("id", awardIds));
// Cascades player_match_stats and the legs of any tie, and takes the man-of-the-match
// references with them.
if ((matches ?? []).length)
  await step("matches", () => db.from("matches").delete().in("id", ids(matches)));
// Cascades standings, groups, rounds and any table adjustments.
if ((stages ?? []).length)
  await step("stages", () => db.from("stages").delete().in("id", ids(stages)));
if (competitionIds.length)
  await step("competitions", () =>
    db.from("competitions").delete().in("id", competitionIds),
  );
// The real memberships keep their row; `joined_gameweek_id` is ON DELETE SET
// NULL, so they lose the Gameweek they joined in and nothing else.
if ((gameweeks ?? []).length)
  await step("gameweeks", () => db.from("gameweeks").delete().in("id", ids(gameweeks)));
if ((demoRosters ?? []).length)
  await step("demo roster memberships", () =>
    db.from("roster_memberships").delete().in("id", ids(demoRosters)),
  );
if ((demoPlayers ?? []).length)
  await step("demo players", () =>
    db.from("players").delete().in("id", ids(demoPlayers)),
  );
if (clubIds.length)
  await step("demo clubs", () => db.from("teams").delete().in("id", clubIds));

for (const manager of managers ?? []) {
  await step(manager.name, () => db.from("managers").delete().eq("id", manager.id));
  if (manager.profile_id) {
    const { error } = await db.auth.admin.deleteUser(manager.profile_id);
    if (error) console.log(`  (login for ${manager.name}: ${error.message})`);
  }
}

const { count: left } = await db
  .from("teams")
  .select("id", { count: "exact", head: true });
const { count: kept } = await db
  .from("roster_memberships")
  .select("id", { count: "exact", head: true })
  .eq("season_id", season.id);

console.log(
  `\n${season.name} is empty. ${left} clubs remain, ${kept} squad memberships kept.` +
    (failures > 0 ? ` ${failures} step(s) FAILED.` : ""),
);
process.exit(failures === 0 ? 0 : 1);
