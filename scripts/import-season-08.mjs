/**
 * Season 8, out of `docs/S08/` and into the database.
 *
 * The season the league is playing right now: two competitions, 19 Gameweeks,
 * 182 matches of which 173 have been played. It is the **first season modelled
 * properly** — Seasons 1–7 came across flat, a stage and some results, because
 * that is all the old database held. This one has Gameweeks that `/matchday`
 * reads, a cup that is a real bracket, and two ties settled by a third match.
 *
 * Everything comes from the workbook. Nothing is invented except the Gameweek
 * dates, which are arithmetic and say so.
 *
 *   node scripts/import-season-08.mjs --dry   # says exactly what it would write
 *   node scripts/import-season-08.mjs
 *
 * Safe to re-run: it refuses to start if the season already has competitions,
 * rather than making a second set.
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";
import { readWorkbook, readFixtures, parseScore } from "./lib/s08.mjs";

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
const WORKBOOK = "docs/S08/Season 8 Web Database.xlsx";

/**
 * Gameweek → what was played in it, from `docs/S08/gameweek.png`.
 *
 * The mapping exists in no sheet. 22 league rounds across 19 Gameweeks,
 * because six of them carried two, with the cup threaded between.
 */
const CALENDAR = {
  1: { vpl: [1] },
  2: { vpl: [2, 3] },
  3: { vpl: [4], vcl: ["Round 1"] },
  4: { vpl: [5], vcl: ["Round 2"] },
  5: { vpl: [6], vcl: ["Round 3"] },
  6: { vpl: [7, 8] },
  7: { vpl: [9], vcl: ["Round 4"] },
  8: { vpl: [10], vcl: ["Round 5"] },
  9: { vpl: [11], vcl: ["Round 6"] },
  10: { vpl: [12, 13] },
  11: { vpl: [14], vcl: ["Quarter Final Playoff Leg 1"] },
  12: { vpl: [15], vcl: ["Quarter Final Playoff Leg 2"] },
  13: { vpl: [16], vcl: ["Quarter Final Leg 1"] },
  14: { vpl: [17], vcl: ["Quarter Final Leg 2"] },
  15: { vpl: [18, 19] },
  16: { vpl: [20], vcl: ["Semi Final Leg 1"] },
  17: { vpl: [21], vcl: ["Semi Final Leg 2"] },
  18: { vpl: [22] },
  19: { vcl: ["Third Place Playoff", "Final"] },
};

const CURRENT_GAMEWEEK = 18;

/**
 * Gameweek 18 closes at 11:59 PM on 30 August, Bangladesh time. That is the
 * only deadline anybody recorded; a Gameweek is five days, so the other
 * eighteen are counted back from it.
 *
 * **These dates are arithmetic, not history.** A match shown as played on 14
 * July was played in that Gameweek, not necessarily on that day.
 */
const LAST_DEADLINE = Date.UTC(2026, 7, 30, 17, 59, 0); // 23:59 UTC+6
const GAMEWEEK_DAYS = 5;

function gameweekDates(number) {
  const deadline = new Date(
    LAST_DEADLINE + (number - CURRENT_GAMEWEEK) * GAMEWEEK_DAYS * 86400000,
  );
  const start = new Date(deadline.getTime() - 4 * 86400000);
  return { deadline: deadline.toISOString(), start: start.toISOString().slice(0, 10) };
}

/** The knockout, in the order it was played. Two-legged unless it says otherwise. */
const KNOCKOUT = [
  {
    number: 1,
    label: "Quarter Final Playoff",
    legs: ["Quarter Final Playoff Leg 1", "Quarter Final Playoff Leg 2"],
  },
  {
    number: 2,
    label: "Quarter Final",
    legs: ["Quarter Final Leg 1", "Quarter Final Leg 2"],
  },
  { number: 3, label: "Semi Final", legs: ["Semi Final Leg 1", "Semi Final Leg 2"] },
  { number: 4, label: "Third Place Playoff", single: "Third Place Playoff" },
  { number: 5, label: "Final", single: "Final" },
];

/**
 * The one club the workbook and the database spell differently.
 *
 * Jawadur kept the fuller name on 27 August; the sheet drops the article. The
 * same difference the crest import had to carry, written down rather than
 * matched by a fuzzy rule — a league where "Beast Era FC" and "Beast Era" could
 * both exist is not a place for guessing at names.
 */
const ALIASES = { "Destroyers FC": "The Destroyers FC" };
const club = (name) => ALIASES[name] ?? name;

const say = (...parts) => console.log(...parts);
const fail = (message) => {
  console.error(`\n${message}`);
  process.exit(1);
};

// ---------------------------------------------------------------------------

const book = readWorkbook(WORKBOOK);
const vplFixtures = readFixtures(book["VPL Result"]);
const vclFixtures = readFixtures(book["VCL Result"]);

const { data: season } = await db
  .from("seasons")
  .select("id, number, name")
  .eq("number", 8)
  .maybeSingle();
if (!season) fail("No Season 08. Has migration 0023 been applied?");

const { count: already } = await db
  .from("competitions")
  .select("id", { count: "exact", head: true })
  .eq("season_id", season.id);
if (already > 0 && !dry) {
  fail(
    `${season.name} already has ${already} competitions. Refusing to make a second set.`,
  );
}

const { data: clubs } = await db.from("teams").select("id, name").eq("status", "active");
const byName = new Map(clubs.map((c) => [c.name, c.id]));

// Every club named anywhere in the workbook has to exist before anything is written.
const named = new Set();
for (const f of [...vplFixtures, ...vclFixtures]) {
  named.add(club(f.home));
  named.add(club(f.away));
  if (f.extra.length >= 3) {
    named.add(club(f.extra[0]));
    named.add(club(f.extra[2]));
  }
}
const missing = [...named].filter((n) => !byName.has(n));
if (missing.length > 0) fail(`Not a club here: ${missing.join(", ")}`);

say(`${season.name}${dry ? "  (dry run — nothing is written)" : ""}`);
say(`  ${named.size} clubs, all found`);
say(
  `  VPL ${vplFixtures.length} fixtures, ${vplFixtures.filter((f) => f.score).length} played`,
);
say(
  `  VCL ${vclFixtures.length} fixtures, ${vclFixtures.filter((f) => f.score).length} played`,
);

// --- what goes where --------------------------------------------------------

const gameweekOf = new Map();
for (const [number, what] of Object.entries(CALENDAR)) {
  for (const round of what.vpl ?? [])
    gameweekOf.set(`VPL:Round ${round}`, Number(number));
  for (const block of what.vcl ?? []) gameweekOf.set(`VCL:${block}`, Number(number));
}

const unmapped = [
  ...new Set(vplFixtures.map((f) => `VPL:${f.block}`)),
  ...new Set(vclFixtures.map((f) => `VCL:${f.block}`)),
].filter((k) => !gameweekOf.has(k));
if (unmapped.length > 0) fail(`No Gameweek for: ${unmapped.join(", ")}`);

say(`  every block maps to a Gameweek`);

if (dry) {
  const ties = KNOCKOUT.filter((r) => r.legs).reduce(
    (n, r) => n + vclFixtures.filter((f) => f.block === r.legs[0]).length,
    0,
  );
  const supermatches = vclFixtures.filter((f) => f.extra.length >= 3).length;
  say(`\nWould create:`);
  say(
    `   2 competitions, 3 stages, 33 rounds, 19 Gameweeks (${CURRENT_GAMEWEEK} current)`,
  );
  say(`   ${vplFixtures.length} league matches`);
  say(
    `   ${vclFixtures.filter((f) => /^Round \d+$/.test(f.block)).length} cup league-phase matches`,
  );
  say(`   ${ties} two-legged ties (${ties * 2} legs) + ${supermatches} supermatches`);
  say(
    `   ${vclFixtures.filter((f) => ["Third Place Playoff", "Final"].includes(f.block)).length} single cup matches`,
  );
  say(`   ${named.size * 2} competition entries`);
  say(`\nNothing was written. Re-run without --dry.`);
  process.exit(0);
}

// --- structure --------------------------------------------------------------

const make = async (table, row, what) => {
  const { data, error } = await db.from(table).insert(row).select("id").single();
  if (error) fail(`${what}: ${error.message}`);
  return data.id;
};

const vplId = await make(
  "competitions",
  {
    season_id: season.id,
    code: "VPL",
    name: "VFA Premier League",
    slug: "vfa-premier-league",
    format: "round_robin",
    status: "active",
    config: { away_goals: false, two_legged_ko: false },
  },
  "VPL",
);

const vclId = await make(
  "competitions",
  {
    season_id: season.id,
    code: "VCL",
    name: "VFA Champions League",
    slug: "vfa-champions-league",
    format: "swiss_ko",
    status: "active",
    // `level_tie: replay` is the record of how Season 8 settled a level tie —
    // beside the results, so a later season changing the rule cannot rewrite it.
    config: { away_goals: false, two_legged_ko: true, level_tie: "replay" },
  },
  "VCL",
);

const vplStage = await make(
  "stages",
  { competition_id: vplId, name: "League Stage", type: "league", order: 1 },
  "VPL stage",
);
// Swiss, not a group: twelve clubs playing six matches each, not everyone.
const vclLeague = await make(
  "stages",
  { competition_id: vclId, name: "League Phase", type: "swiss", order: 1 },
  "VCL league phase",
);
const vclKnockout = await make(
  "stages",
  { competition_id: vclId, name: "Knockout", type: "knockout", order: 2 },
  "VCL knockout",
);

const vplRounds = new Map();
for (let n = 1; n <= 22; n++) {
  vplRounds.set(
    n,
    await make(
      "rounds",
      { stage_id: vplStage, number: n, label: `Round ${n}` },
      `VPL round ${n}`,
    ),
  );
}
const vclLeagueRounds = new Map();
for (let n = 1; n <= 6; n++) {
  vclLeagueRounds.set(
    `Round ${n}`,
    await make(
      "rounds",
      { stage_id: vclLeague, number: n, label: `Round ${n}` },
      `VCL round ${n}`,
    ),
  );
}
const vclKoRounds = new Map();
for (const r of KNOCKOUT) {
  vclKoRounds.set(
    r.label,
    await make(
      "rounds",
      { stage_id: vclKnockout, number: r.number, label: r.label },
      r.label,
    ),
  );
}

const gameweeks = new Map();
for (let n = 1; n <= 19; n++) {
  const { start, deadline } = gameweekDates(n);
  gameweeks.set(
    n,
    await make(
      "gameweeks",
      {
        season_id: season.id,
        number: n,
        name: `Gameweek ${n}`,
        start_date: start,
        deadline,
        status: n < CURRENT_GAMEWEEK ? "completed" : "active",
        is_current: n === CURRENT_GAMEWEEK,
      },
      `Gameweek ${n}`,
    ),
  );
}

for (const competition_id of [vplId, vclId]) {
  const { error } = await db
    .from("competition_teams")
    .insert([...named].map((name) => ({ competition_id, team_id: byName.get(name) })));
  if (error) fail(`entries: ${error.message}`);
}

say(
  `\n  2 competitions, 3 stages, ${vplRounds.size + vclLeagueRounds.size + vclKoRounds.size} rounds, 19 Gameweeks`,
);

// --- matches ----------------------------------------------------------------

const insertMatch = async (row) => {
  const { data, error } = await db.from("matches").insert(row).select("id").single();
  if (error) fail(`match ${row.home_team_id} v ${row.away_team_id}: ${error.message}`);
  return data.id;
};

const base = (fixture, extra) => ({
  home_team_id: byName.get(club(fixture.home)),
  away_team_id: byName.get(club(fixture.away)),
  status: fixture.score ? "played" : "scheduled",
  home_score: fixture.score?.home ?? null,
  away_score: fixture.score?.away ?? null,
  ...extra,
});

let written = 0;
for (const f of vplFixtures) {
  const round = Number(f.block.match(/\d+/)[0]);
  await insertMatch(
    base(f, {
      competition_id: vplId,
      stage_id: vplStage,
      round_id: vplRounds.get(round),
      gameweek_id: gameweeks.get(gameweekOf.get(`VPL:${f.block}`)),
    }),
  );
  written++;
}
say(`  ${written} league matches`);

let cup = 0;
for (const f of vclFixtures.filter((x) => /^Round \d+$/.test(x.block))) {
  await insertMatch(
    base(f, {
      competition_id: vclId,
      stage_id: vclLeague,
      round_id: vclLeagueRounds.get(f.block),
      gameweek_id: gameweeks.get(gameweekOf.get(`VCL:${f.block}`)),
    }),
  );
  cup++;
}
say(`  ${cup} cup league-phase matches`);

/*
  The knockout.

  A tie is one match row with `is_two_legged`, and each leg is a match of its
  own carrying `tie_id` and its leg number (0025). The trigger derives the
  aggregate from the legs — nobody types it. Leg 1's home side is the tie's
  home side, which is how the sheet reads it.

  Each leg keeps its own Gameweek. The sheet is explicit about this and the
  calendar above carries it: Quarter Final Playoff Leg 1 was Gameweek 11 and
  Leg 2 was Gameweek 12. The tie itself sits in leg 2's Gameweek, which is when
  it was settled.
*/
let ties = 0;
let supermatches = 0;
for (const round of KNOCKOUT) {
  if (round.single) {
    for (const f of vclFixtures.filter((x) => x.block === round.single)) {
      await insertMatch(
        base(f, {
          competition_id: vclId,
          stage_id: vclKnockout,
          round_id: vclKoRounds.get(round.label),
          gameweek_id: gameweeks.get(gameweekOf.get(`VCL:${round.single}`)),
        }),
      );
    }
    continue;
  }

  const first = vclFixtures.filter((x) => x.block === round.legs[0]);
  const second = vclFixtures.filter((x) => x.block === round.legs[1]);

  for (const leg1 of first) {
    const leg2 = second.find((x) => x.home === leg1.away && x.away === leg1.home);
    if (!leg2) fail(`${round.label}: no second leg for ${leg1.home} v ${leg1.away}`);

    const legGameweek = [
      gameweeks.get(gameweekOf.get(`VCL:${round.legs[0]}`)),
      gameweeks.get(gameweekOf.get(`VCL:${round.legs[1]}`)),
    ];
    // The tie is settled in the second leg's Gameweek, and so is a supermatch.
    const gameweek = legGameweek[1];

    /*
      A supermatch, where there is one. It goes in first so the tie can point
      at it: a real match row, in the same round, because it was a real match.
    */
    let deciderId = null;
    if (leg2.extra.length >= 3) {
      const score = parseScore(leg2.extra[1]);
      deciderId = await insertMatch({
        competition_id: vclId,
        stage_id: vclKnockout,
        round_id: vclKoRounds.get(round.label),
        gameweek_id: gameweek,
        home_team_id: byName.get(club(leg2.extra[0])),
        away_team_id: byName.get(club(leg2.extra[2])),
        status: "played",
        home_score: score.home,
        away_score: score.away,
      });
      supermatches++;
    }

    const tieId = await insertMatch({
      competition_id: vclId,
      stage_id: vclKnockout,
      round_id: vclKoRounds.get(round.label),
      gameweek_id: gameweek,
      home_team_id: byName.get(club(leg1.home)),
      away_team_id: byName.get(club(leg1.away)),
      status: leg1.score && leg2.score ? "played" : "scheduled",
      is_two_legged: true,
      decider_match_id: deciderId,
    });

    for (const [number, leg] of [
      [1, leg1],
      [2, leg2],
    ]) {
      await insertMatch({
        competition_id: vclId,
        stage_id: vclKnockout,
        round_id: vclKoRounds.get(round.label),
        gameweek_id: legGameweek[number - 1],
        home_team_id: byName.get(club(leg.home)),
        away_team_id: byName.get(club(leg.away)),
        home_score: leg.score?.home ?? null,
        away_score: leg.score?.away ?? null,
        status: leg.score ? "played" : "scheduled",
        tie_id: tieId,
        leg: number,
      });
    }
    ties++;
  }
}
say(`  ${ties} two-legged ties, ${supermatches} supermatches`);

const { count: total } = await db
  .from("matches")
  .select("id", { count: "exact", head: true })
  .in("competition_id", [vplId, vclId]);
say(`\n${season.name} holds ${total} matches. Run the verifier next.`);
process.exit(0);
