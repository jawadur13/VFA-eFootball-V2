/**
 * Who ran which club, in which season.
 *
 * The database could not say. `/managers/<id>` carries a comment explaining
 * why it shows the club's record rather than the manager's: nothing recorded
 * who managed what and when, so "seasons managed" and "clubs run" did not
 * exist as facts.
 *
 * `season_team_snapshots` is where they belong. It has been there since the
 * first migration — `(season_id, team_id)` with the club's name, crest and
 * `manager_id` as they stood that season — and has been empty, because it is
 * only written when a season is closed and none has been closed since.
 *
 * **Why here and not by dropping the unique constraint on `teams.manager_id`.**
 * That column is not a label, it is a permission boundary: four RLS and storage
 * rules read `manager_id = current_manager_id()` to decide who may edit a club,
 * upload its crest, and name its captain. Letting one manager row sit on two
 * clubs would hand whoever runs the live club write access to the retired one
 * as well. So the column keeps meaning *who runs this club now*, which is what
 * every one of those checks wants, and history goes in the table built for it.
 *
 * That also settles Chatgaiya FC, which is what prompted this. Tashil Tazim
 * manages The Hate Central FC today and ran Chatgaiya before it; he can be
 * recorded against both without being detached from the one he actually runs.
 *
 * **The assumption, stated once.** A manager is credited with every season
 * their club played. That is what the association said to do, and it is a real
 * assumption: if somebody took a club over halfway through its life, this
 * credits them with the seasons before they arrived. Correcting one is a matter
 * of deleting a row, and the script will not overwrite what it did not write.
 *
 * Retired clubs only. The twelve still playing have a manager on record but
 * nothing says they held the club through its earlier seasons, and guessing
 * that would put invented history on a live page.
 *
 *   node scripts/backfill-manager-history.mjs --dry
 *   node scripts/backfill-manager-history.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";

loadEnv();
assertSafeTarget({ readOnly: ["--dry"] });
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const dry = process.argv.includes("--dry");

/**
 * Chatgaiya FC's manager is not on `teams.manager_id` and cannot be: Tashil
 * Tazim's manager row belongs to The Hate Central FC. Named here instead.
 */
const ALSO_RAN = [["chatgaiya-fc", "Tashil Tazim"]];

const must = (result, what) => {
  if (result.error) {
    console.error(`${what}: ${result.error.message}`);
    process.exit(1);
  }
  return result.data;
};

const seasons = must(await db.from("seasons").select("id, number, status"), "seasons");
const teams = must(
  await db.from("teams").select("id, name, short_name, slug, status, logo_url, manager_id"),
  "teams",
);
const managers = must(await db.from("managers").select("id, name"), "managers");
const competitions = must(await db.from("competitions").select("id, season_id"), "competitions");
const entries = must(await db.from("competition_teams").select("competition_id, team_id"), "entries");
const existing = must(
  await db.from("season_team_snapshots").select("season_id, team_id"),
  "snapshots",
);

const seasonOfCompetition = new Map(competitions.map((c) => [c.id, c.season_id]));
const managerById = new Map(managers.map((m) => [m.id, m]));
const managerByName = new Map(managers.map((m) => [m.name.toLowerCase(), m]));
const already = new Set(existing.map((s) => `${s.season_id}:${s.team_id}`));

/** Which seasons a club was entered in — the club's whole life. */
const seasonsOf = (teamId) =>
  [
    ...new Set(
      entries
        .filter((e) => e.team_id === teamId)
        .map((e) => seasonOfCompetition.get(e.competition_id)),
    ),
  ].filter(Boolean);

const rows = [];
const skipped = [];

for (const team of teams.filter((t) => t.status !== "active")) {
  const named = ALSO_RAN.find(([slug]) => slug === team.slug)?.[1];
  const manager = named
    ? managerByName.get(named.toLowerCase())
    : team.manager_id
      ? managerById.get(team.manager_id)
      : null;

  if (!manager) {
    skipped.push(`${team.name} — no manager on record`);
    continue;
  }

  const played = seasonsOf(team.id);
  if (played.length === 0) {
    skipped.push(`${team.name} — entered no season`);
    continue;
  }

  for (const seasonId of played) {
    // Never overwrite: a row already here was written by closing a season, or
    // corrected by hand, and either way it knows better than this script does.
    if (already.has(`${seasonId}:${team.id}`)) {
      skipped.push(`${team.name} S${seasons.find((s) => s.id === seasonId)?.number} — already recorded`);
      continue;
    }
    rows.push({
      season_id: seasonId,
      team_id: team.id,
      name: team.name,
      short_name: team.short_name,
      logo_url: team.logo_url,
      manager_id: manager.id,
      manager_name: manager.name,
    });
  }
}

const numberOf = new Map(seasons.map((s) => [s.id, s.number]));
rows.sort(
  (a, b) => a.name.localeCompare(b.name) || numberOf.get(a.season_id) - numberOf.get(b.season_id),
);

const byClub = new Map();
for (const r of rows) {
  const key = `${r.name} — ${r.manager_name}`;
  byClub.set(key, [...(byClub.get(key) ?? []), numberOf.get(r.season_id)]);
}
for (const [key, list] of byClub) {
  console.log(`  ${key.padEnd(50)} seasons ${list.sort((a, b) => a - b).join(", ")}`);
}
for (const note of skipped) console.log(`  skip  ${note}`);

if (dry) {
  console.log(`\n${rows.length} rows would be written across ${byClub.size} clubs.`);
  process.exit(0);
}

if (rows.length > 0) {
  const { error } = await db.from("season_team_snapshots").insert(rows);
  if (error) {
    console.error(`\ninsert: ${error.message}`);
    process.exit(1);
  }
}

console.log(`\n${rows.length} rows written across ${byClub.size} clubs.`);
