#!/usr/bin/env node
/**
 * Season 01 was a league **and** a knockout, and came in as one league.
 *
 * Its Premier League ran a round-robin and then a four-team playoff — two
 * semi-finals, a final and a third-place match. The old database recorded all
 * of it as one flat list, so the import put the playoff into the league table
 * and the table came out wrong: clubs with 8 or 10 matches rather than the same
 * number, and a champion sitting third in its own table.
 *
 * This moves the last four matches into a knockout stage of their own. It does
 * not touch the results — same scores, same clubs, same home and away, same
 * timestamps. Only which stage they belong to.
 *
 * The table then rebuilds itself: moving a match fires the recompute trigger
 * for both the stage it left and the one it joined, so `standings` is never
 * written to here at all.
 *
 *   node scripts/fix-season-01.mjs            # dry run
 *   node scripts/fix-season-01.mjs --commit
 */

import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";

loadEnv();
assertSafeTarget({ optIn: ["--commit"] });

const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);

const commit = process.argv.includes("--commit");

const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

/**
 * The playoff, as Jawadur described it against the recorded order.
 *
 * Identified by the clubs and the score rather than by position, so this
 * cannot quietly move the wrong match if anything about the ordering changes.
 */
const PLAYOFF = [
  { home: "Chatgaiya FC", away: "Wretchedly Terrible FC", hs: 4, as: 0, round: 1 },
  { home: "FC Narsingdi Blasters", away: "Ginger FC", hs: 0, as: 0, round: 1 },
  { home: "Chatgaiya FC", away: "FC Narsingdi Blasters", hs: 0, as: 1, round: 2 },
  { home: "Ginger FC", away: "Wretchedly Terrible FC", hs: 4, as: 0, round: 3 },
];

const ROUNDS = [
  { number: 1, label: "Semi-finals" },
  { number: 2, label: "Final" },
  { number: 3, label: "Third-place play-off" },
];

/**
 * The semi-final that finished level.
 *
 * Narsingdi went on to play the final, so they won the shootout. Its score was
 * never recorded and is gone, which is what `penalty_winner_team_id` exists
 * for — see migration 0013. No score is invented.
 */
const SHOOTOUT_WINNER = "FC Narsingdi Blasters";

const say = (line) => console.log(line);

const { data: season } = await db
  .from("seasons")
  .select("id, name")
  .eq("number", 1)
  .maybeSingle();

if (!season) {
  console.error("Season 01 is not in this database. Run the import first.");
  process.exit(1);
}

const { data: competition } = await db
  .from("competitions")
  .select("id, name")
  .eq("season_id", season.id)
  .eq("code", "VPL")
  .maybeSingle();

if (!competition) {
  console.error("Season 01 has no Premier League competition.");
  process.exit(1);
}

const { data: stages } = await db
  .from("stages")
  .select("id, name, type")
  .eq("competition_id", competition.id);

if (stages.some((s) => s.type === "knockout")) {
  say("Season 01 already has a knockout stage. Nothing to do.");
  process.exit(0);
}

const { data: matches } = await db
  .from("matches")
  .select("id, home_score, away_score, home:home_team_id(id, name), away:away_team_id(id, name)")
  .eq("competition_id", competition.id);

// Find each playoff match by who played and what the score was.
const found = [];
for (const wanted of PLAYOFF) {
  const hit = matches.find(
    (m) =>
      m.home?.name === wanted.home &&
      m.away?.name === wanted.away &&
      m.home_score === wanted.hs &&
      m.away_score === wanted.as,
  );
  if (!hit) {
    console.error(
      `Could not find ${wanted.home} ${wanted.hs}-${wanted.as} ${wanted.away}. Nothing changed.`,
    );
    process.exit(1);
  }
  found.push({ ...wanted, id: hit.id, homeId: hit.home.id, awayId: hit.away.id });
}

say(`\n${commit ? "COMMITTING" : "Dry run — nothing will be written"}\n`);
say(`${season.name} · ${competition.name}`);
say(`  ${matches.length} matches, ${matches.length - found.length} of them league\n`);

for (const round of ROUNDS) {
  say(`  ${round.label}`);
  for (const m of found.filter((f) => f.round === round.number)) {
    const shootout = m.hs === m.as;
    say(
      `    ${m.home} ${m.hs}-${m.as} ${m.away}` +
        (shootout ? `   → ${SHOOTOUT_WINNER} on penalties, score unknown` : ""),
    );
  }
}

if (!commit) {
  say(`\nAdd --commit to move them. The league table rebuilds itself.`);
  process.exit(0);
}

const { data: knockout, error: stageError } = await db
  .from("stages")
  .insert({
    competition_id: competition.id,
    name: "Playoffs",
    type: "knockout",
    order: 2,
  })
  .select("id")
  .single();
if (stageError) throw new Error(`knockout stage — ${stageError.message}`);

const roundIds = new Map();
for (const round of ROUNDS) {
  const { data, error } = await db
    .from("rounds")
    .insert({ stage_id: knockout.id, number: round.number, label: round.label })
    .select("id")
    .single();
  if (error) throw new Error(`round ${round.label} — ${error.message}`);
  roundIds.set(round.number, data.id);
}

for (const m of found) {
  const update = {
    stage_id: knockout.id,
    round_id: roundIds.get(m.round),
  };

  // The level semi-final: penalties happened, the score did not survive.
  if (m.hs === m.as) {
    update.penalties = true;
    update.penalty_winner_team_id =
      m.home === SHOOTOUT_WINNER ? m.homeId : m.awayId;
  }

  const { error } = await db.from("matches").update(update).eq("id", m.id);
  if (error) throw new Error(`moving ${m.home} v ${m.away} — ${error.message}`);
}

say(`\nMoved ${found.length} matches into a knockout stage.`);
say(`The league table has been recomputed by the database, not by this script.`);
say(`\nThe public pages are cached — restart the dev server to see it.`);
