/**
 * Put the right dates on the seasons.
 *
 * `activateSeason` used to stamp `started_on` with the day the button was
 * pressed, so Season 8 — whose first Gameweek opened on 2 June 2026 — carried
 * 22 August, the day it was activated. Eleven weeks out, in a column the
 * archive and the sitemap both read.
 *
 * The code is fixed (`src/lib/season-window.ts`); this repairs what it wrote.
 * The rule is the same one the actions now use, so a season fixed here and a
 * season closed tomorrow agree:
 *
 *   started_on — the first Gameweek's start date
 *   ended_on   — the deadline of the last Gameweek already reached
 *
 * Seasons 1–7 have no Gameweeks at all — they were imported as results, not as
 * a calendar — so there is nothing to derive and they are left null rather than
 * given a date somebody made up.
 *
 * `ended_on` is only written for a season that is already `completed`. An
 * active season has not ended, whatever its Gameweeks have got through.
 *
 *   node scripts/fix-season-dates.mjs --dry
 *   node scripts/fix-season-dates.mjs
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
const now = new Date();
const asDate = (t) => new Date(t).toISOString().slice(0, 10);

const { data: seasons, error: seasonError } = await db
  .from("seasons")
  .select("id, number, name, status, started_on, ended_on")
  .order("number");
if (seasonError) {
  console.error(seasonError.message);
  process.exit(1);
}

const { data: gameweeks, error: gwError } = await db
  .from("gameweeks")
  .select("season_id, number, start_date, deadline");
if (gwError) {
  console.error(gwError.message);
  process.exit(1);
}

let changed = 0;
let left = 0;

for (const season of seasons) {
  const own = gameweeks.filter((g) => g.season_id === season.id);

  if (own.length === 0) {
    console.log(
      `  S0${season.number}  no Gameweeks — left as ${season.started_on ?? "null"} → ${season.ended_on ?? "null"}`,
    );
    left += 1;
    continue;
  }

  const startedOn = own.reduce(
    (first, g) => (g.start_date < first ? g.start_date : first),
    own[0].start_date,
  );
  const reached = own.filter((g) => new Date(g.deadline) <= now);
  const endedOn =
    season.status === "completed" && reached.length > 0
      ? reached.reduce((last, g) => (asDate(g.deadline) > last ? asDate(g.deadline) : last),
          asDate(reached[0].deadline))
      : null;

  const patch = {};
  if (season.started_on !== startedOn) patch.started_on = startedOn;
  // Never clear a date that is already there — only correct a wrong one.
  if (endedOn && season.ended_on !== endedOn) patch.ended_on = endedOn;

  if (Object.keys(patch).length === 0) {
    console.log(`  S0${season.number}  already right — ${season.started_on} → ${season.ended_on ?? "still running"}`);
    left += 1;
    continue;
  }

  const was = `${season.started_on ?? "null"} → ${season.ended_on ?? "null"}`;
  const will = `${patch.started_on ?? season.started_on ?? "null"} → ${patch.ended_on ?? season.ended_on ?? "null"}`;

  if (dry) {
    console.log(`  S0${season.number}  would fix  ${was}   becomes   ${will}`);
    changed += 1;
    continue;
  }

  const { error } = await db.from("seasons").update(patch).eq("id", season.id);
  if (error) {
    console.log(`  S0${season.number}  FAIL  ${error.message}`);
    continue;
  }
  console.log(`  S0${season.number}  FIXED  ${was}   becomes   ${will}   (${own.length} Gameweeks)`);
  changed += 1;
}

console.log(`\n${changed} ${dry ? "would change" : "changed"}, ${left} left alone.`);
