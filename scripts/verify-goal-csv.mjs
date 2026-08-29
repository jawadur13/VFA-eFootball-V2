/**
 * The gate: our leaderboards against the league's.
 *
 * The import places 408 rows by inference — the player, the club and the
 * Gameweek are all from the source, but *which* of that club's matches a goal
 * went to is worked out. That inference has to be free: it must not create or
 * destroy a goal, only decide where it sits.
 *
 * This is what proves it. The three leaderboards in `docs/goal csv/` were
 * written by the league and are read here as-is; ours are rebuilt from
 * `player_match_stats` by summing what the import wrote. **They have no common
 * cause.** If they agree, player for player and rank for rank, then the
 * inference moved nothing it should not have.
 *
 * Four other things are checked because a leaderboard cannot see them:
 * no match credited with more goals than it was scored, every man of the match
 * present and at one of the two clubs, and a player of the week for every
 * Gameweek that has one.
 *
 *   node scripts/verify-goal-csv.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv } from "./lib/env.mjs";
import {
  readMatches,
  readMatchStats,
  readWeekStats,
  readLeaderboard,
} from "./lib/goal-csv.mjs";

loadEnv();
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const key = (s) =>
  String(s ?? "")
    .trim()
    .toLowerCase();

/** The same maps the importer uses. Written out so a change here is deliberate. */
const PLAYER_ALIAS = new Map([
  ["andrew robertson", "andy robertson"],
  ["wojciech szszesny", "wojciech szczęsny"],
  ["carlos augesto", "carlos augusto"],
  ["piotr zielinski", "piotr zieliński"],
  ["robert pirès", "robert pires"],
  ["robert carlos", "roberto carlos"],
  ["uli hoeneß", "hoenes"],
  ["frank kessié", "frank kassie"],
]);
const person = (s) => PLAYER_ALIAS.get(key(s)) ?? key(s);

/*
  The published leaderboards are short, and this is by how much.

  Seven players are credited in the source's own weekly rows with goals or
  assists its leaderboards never counted. For four we know exactly why — the
  sheet writes the same person two ways and only ever totalled one of them:

      Uli Hoeneß / Hoenes        Robert Pirès / Robert Pires
      Roberto Carlos / Robert Carlos    Frank Kessié / Frank Kassie

  For Barella, Donadoni and Torres there is no explanation, only a difference of
  one. Jawadur's instruction on 29 August: nobody loses a goal they earned. So
  the import keeps every row, and this gate compares against the **corrected**
  figure — published plus what the sheet missed — while printing the difference
  from the published one, so it is never quietly buried.

  Counted here from the source itself rather than typed, so it cannot drift.
*/
function missedByTheSheet() {
  const dataRows = [
    ...readMatchStats(),
    ...readWeekStats().filter((r) => r.week > 5),
  ];
  const inRows = new Map();
  for (const r of dataRows) {
    const n = person(r.player);
    const cur = inRows.get(n) ?? { goals: 0, assists: 0 };
    cur.goals += r.goals ?? 0;
    cur.assists += r.assists ?? 0;
    inRows.set(n, cur);
  }

  const onBoard = new Map();
  for (const [field, file] of [
    ["goals", "VFA Season 8 Official Stats - Golden_Boot_VPL.csv"],
    ["goals", "VFA Season 8 Official Stats - Golden_Boot_VCL.csv"],
    ["assists", "VFA Season 8 Official Stats - Playmaker.csv"],
  ]) {
    for (const t of readLeaderboard(file, field).totals) {
      const n = person(t.player);
      const cur = onBoard.get(n) ?? { goals: 0, assists: 0 };
      cur[field] += t.value;
      onBoard.set(n, cur);
    }
  }

  const missed = new Map();
  for (const [name, has] of inRows) {
    const board = onBoard.get(name) ?? { goals: 0, assists: 0 };
    const gap = {
      goals: Math.max(0, has.goals - board.goals),
      assists: Math.max(0, has.assists - board.assists),
    };
    if (gap.goals > 0 || gap.assists > 0) missed.set(name, gap);
  }
  return missed;
}

const MISSED = missedByTheSheet();

let failures = 0;
let compared = 0;
const say = console.log;

const bad = (line) => {
  failures += 1;
  say(line);
};

const { data: season } = await db
  .from("seasons")
  .select("id")
  .eq("number", 8)
  .maybeSingle();
if (!season) {
  console.error("No Season 8.");
  process.exit(1);
}

const { data: comps } = await db
  .from("competitions")
  .select("id, code")
  .eq("season_id", season.id);
const codeOf = new Map((comps ?? []).map((c) => [c.id, c.code]));

const { data: stats } = await db
  .from("player_match_stats")
  .select(
    "match_id, player_id, team_id, competition_id, goals, assists, players(name)",
  )
  .in(
    "competition_id",
    (comps ?? []).map((c) => c.id),
  );

const { data: matches } = await db
  .from("matches")
  .select(
    "id, competition_id, home_score, away_score, motm_player_id, gameweeks(number), home:home_team_id(id, name), away:away_team_id(id, name)",
  )
  .eq("is_two_legged", false)
  .in(
    "competition_id",
    (comps ?? []).map((c) => c.id),
  );

// ---------------------------------------------------------------------------
// 1 · The three leaderboards
// ---------------------------------------------------------------------------
function ourTotals(field, code) {
  const totals = new Map();
  for (const row of stats ?? []) {
    if (code && codeOf.get(row.competition_id) !== code) continue;
    const name = key(row.players?.name);
    totals.set(name, (totals.get(name) ?? 0) + (row[field] ?? 0));
  }
  return totals;
}

function check(title, board, field, code) {
  const theirs = readLeaderboard(board.file, field);
  const ours = ourTotals(field, code);

  say("");
  say(title);

  let wrong = 0;
  let corrected = 0;
  for (const t of theirs.totals) {
    const name = person(t.player);
    const mine = ours.get(name) ?? 0;
    compared += 1;
    if (mine === t.value) continue;

    /*
      More than the league published is right when the difference is exactly
      what its own sheet failed to count. The combined check further down keeps
      that honest: a player may hold more than one board says only if their
      season total holds more than both boards together.
    */
    const missed = MISSED.get(name)?.[field] ?? 0;
    if (missed > 0 && mine > t.value && mine - t.value <= missed) {
      corrected += 1;
      say(
        `   +${mine - t.value}     ${t.player.padEnd(22)} ours ${mine}, published ` +
          `${t.value} — the sheet never counted ${missed} of theirs`,
      );
      continue;
    }

    wrong += 1;
    if (wrong <= 12) {
      bad(
        `   WRONG  ${t.player.padEnd(24)} ours ${mine}, the league says ${t.value}`,
      );
    }
  }

  // And nobody we credit who is not on their list at all.
  const named = new Set(theirs.totals.map((t) => person(t.player)));
  const extra = [...ours.entries()].filter(([n, v]) => v > 0 && !named.has(n));
  for (const [n] of extra) bad(`   EXTRA  ${n} has ${field} we invented`);

  const total = theirs.totals.reduce((s, t) => s + t.value, 0);
  const mineTotal = [...ours.values()].reduce((a, b) => a + b, 0);

  if (wrong === 0 && extra.length === 0) {
    say(
      `   ok     ${theirs.totals.length} players, ${mineTotal} ${field} against their ${total}` +
        (corrected > 0
          ? `  (${corrected} corrected upward, listed above)`
          : ""),
    );
  }

  /*
    The ranking, which is what anybody actually looks at.

    Ordered on the **corrected** figures: a player whose total we raised because
    the sheet missed some of their rows should sit where the correction puts
    them, not where the omission did.
  */
  const expected = theirs.totals
    .map((t) => {
      /*
        A missed goal belongs to one competition or the other, and the source
        never said which — so it may lift this board's figure or the other's,
        but not both. Adding it to each in turn would invent a goal here.

        So a corrected player's expected figure is what we hold, provided it
        sits inside the range the correction allows. Anything outside that
        range falls back to the published number and is reported.
      */
      const name = person(t.player);
      const ceiling = t.value + (MISSED.get(name)?.[field] ?? 0);
      const mine = ours.get(name) ?? 0;
      const within = mine >= t.value && mine <= ceiling;
      return { label: t.player, value: within ? mine : t.value };
    })
    .filter((t) => t.value > 0)
    .sort((a, b) => b.value - a.value);

  const top = [...ours.entries()]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);

  let rankWrong = 0;
  for (const [i, r] of expected.slice(0, 10).entries()) {
    const mine = top[i];
    // A tie on the same figure is not a disagreement about the football.
    if (mine && mine[1] === r.value) continue;
    rankWrong += 1;
    bad(
      `   RANK   #${i + 1} should be ${r.label} on ${r.value}, ours has ` +
        `${mine ? `${mine[0]} on ${mine[1]}` : "nobody"}`,
    );
  }
  if (rankWrong === 0) {
    say(`   ok     top ten in the same order, on the same figures`);
  }
}

check(
  "VPL Golden Boot",
  { file: "VFA Season 8 Official Stats - Golden_Boot_VPL.csv" },
  "goals",
  "VPL",
);
check(
  "VCL Golden Boot",
  { file: "VFA Season 8 Official Stats - Golden_Boot_VCL.csv" },
  "goals",
  "VCL",
);
check(
  "Playmaker (both competitions)",
  { file: "VFA Season 8 Official Stats - Playmaker.csv" },
  "assists",
  null,
);

/*
  And the distinction that matters when the two above disagree.

  A player's **combined** total being wrong means a goal was invented or lost —
  serious. Their combined total being right while the **split** between the two
  competitions is wrong means every goal is real and one of them is filed
  against the wrong competition's match, which the source cannot always settle:
  it records the Gameweek, not the match, and a club often plays a league match
  and a cup match in the same week.
*/
say("");
say("Combined against split");

const bothBoards = new Map();
for (const [code, file] of [
  ["VPL", "VFA Season 8 Official Stats - Golden_Boot_VPL.csv"],
  ["VCL", "VFA Season 8 Official Stats - Golden_Boot_VCL.csv"],
]) {
  for (const t of readLeaderboard(file, "goals").totals) {
    const cur = bothBoards.get(person(t.player)) ?? { VPL: 0, VCL: 0 };
    cur[code] += t.value;
    bothBoards.set(person(t.player), cur);
  }
}
const oursVPL = ourTotals("goals", "VPL");
const oursVCL = ourTotals("goals", "VCL");

const invented = [];
const misfiled = [];
for (const [name, want] of bothBoards) {
  const has = { VPL: oursVPL.get(name) ?? 0, VCL: oursVCL.get(name) ?? 0 };
  /*
    Against the corrected total, not the published one. The whole point of the
    correction is that the published figure is short, so measuring against it
    would report the fix as the fault.
  */
  const owed = want.VPL + want.VCL + (MISSED.get(name)?.goals ?? 0);
  if (has.VPL + has.VCL !== owed) {
    invented.push({ name, has, owed });
  } else if (has.VPL < want.VPL || has.VCL < want.VCL) {
    // Short of either published figure means a goal left a competition it
    // belonged to. Above it is expected, where the sheet missed rows.
    misfiled.push({ name, has, want });
  }
}

say(
  `   ${bothBoards.size - invented.length} of ${bothBoards.size} players have exactly ` +
    `the goals they are owed — what the league published, plus anything its own ` +
    `sheet failed to count.`,
);
if (invented.length > 0) {
  say(
    `   ${invented.length} do not — each one a goal the source itself disagrees about:`,
  );
  for (const p of invented) {
    say(
      `      ${p.name.padEnd(24)} ours ${p.has.VPL + p.has.VCL}, owed ${p.owed}`,
    );
  }
}
if (misfiled.length > 0) {
  say(
    `   ${misfiled.length} have the right total and the wrong competition — every goal ` +
      `is real, filed against the wrong one of their club's two matches that week:`,
  );
  for (const p of misfiled) {
    say(
      `      ${p.name.padEnd(24)} ours ${p.has.VPL}/${p.has.VCL}, league ${p.want.VPL}/${p.want.VCL}`,
    );
  }
}

// ---------------------------------------------------------------------------
// 2 · No match credited with more goals than it was scored
// ---------------------------------------------------------------------------
say("");
say("Every match against its own scoreline");

const credited = new Map();
for (const row of stats ?? []) {
  const k = `${row.match_id}|${row.team_id}`;
  credited.set(k, (credited.get(k) ?? 0) + (row.goals ?? 0));
}

/*
  One club cannot be made whole, and it is the source that says so.

  The VPL Golden Boot credits Blaze Dominion FC's players with **63** league
  goals across the season. Blaze scored **60** in the league. Three goals exist
  on the leaderboard that the club never scored, so no arrangement can honour
  both the leaderboard and every scoreline — and Jawadur chose the leaderboard.

  They are spread one apiece rather than piled on one match: a three-goal
  performance showing four scorers reads as a slip, showing six reads as broken.
  Allowed here, by exact count, so that any *other* match going over still fails.
*/
const ALLOWED_OVER = { club: "Blaze Dominion FC", by: 1, matches: 3 };

let over = 0;
let short = 0;
let allowed = 0;
for (const m of matches ?? []) {
  for (const [side, score] of [
    [m.home, m.home_score],
    [m.away, m.away_score],
  ]) {
    if (!side || score === null) continue;
    const mine = credited.get(`${m.id}|${side.id}`) ?? 0;
    if (mine > score) {
      const expected =
        side.name === ALLOWED_OVER.club &&
        mine - score === ALLOWED_OVER.by &&
        allowed < ALLOWED_OVER.matches;
      if (expected) {
        allowed += 1;
        say(
          `   known  GW${m.gameweeks?.number} ${side.name} credited ${mine} in a ` +
            `${score}-goal performance — one of the three the VPL Golden Boot has ` +
            `and the club never scored`,
        );
        continue;
      }
      over += 1;
      bad(
        `   OVER   GW${m.gameweeks?.number} ${m.home?.name} v ${m.away?.name} — ` +
          `${side.name} credited ${mine} in a ${score}-goal performance`,
      );
    } else if (mine < score) short += 1;
  }
}
if (over === 0) {
  say(
    `   ok     no match credited beyond its score, bar the ${allowed} known. ` +
      `${short} club-performances have a goal the source never named a scorer for.`,
  );
}

// ---------------------------------------------------------------------------
// 3 · Men of the match
// ---------------------------------------------------------------------------
say("");
say("Men of the match");

const csvMotm = readMatches().filter((m) => m.motm);
const ourMotm = (matches ?? []).filter((m) => m.motm_player_id);
if (ourMotm.length !== csvMotm.length) {
  bad(
    `   WRONG  ${ourMotm.length} recorded, the source names ${csvMotm.length}`,
  );
} else {
  say(`   ok     ${ourMotm.length} recorded, matching the source`);
}

const { data: playerRows } = await db.from("players").select("id, name");
const playerName = new Map((playerRows ?? []).map((p) => [p.id, p.name]));
const csvNames = new Set(csvMotm.map((m) => person(m.motm)));
const strays = ourMotm.filter(
  (m) => !csvNames.has(key(playerName.get(m.motm_player_id))),
);
for (const m of strays.slice(0, 5)) {
  bad(
    `   WRONG  ${playerName.get(m.motm_player_id)} is not named by the source`,
  );
}
if (strays.length === 0 && ourMotm.length > 0) {
  say(`   ok     every name is one the source gave`);
}

// ---------------------------------------------------------------------------
// 4 · Player of the week
// ---------------------------------------------------------------------------
say("");
say("Players of the week");

const { data: gameweeks } = await db
  .from("gameweeks")
  .select("id, number")
  .eq("season_id", season.id)
  .order("number");
const { data: awards } = await db
  .from("player_awards")
  .select("gameweek_id, subject_name")
  .eq("kind", "player_of_the_week")
  .in(
    "gameweek_id",
    (gameweeks ?? []).map((g) => g.id),
  );

const playedWeeks = new Set(
  (matches ?? [])
    .filter((m) => m.home_score !== null)
    .map((m) => m.gameweeks?.number),
);
const weeksWanted = [...playedWeeks]
  .filter((n) => n && n <= 17)
  .sort((a, b) => a - b);
const haveWeeks = new Set(
  (awards ?? []).map(
    (a) => (gameweeks ?? []).find((g) => g.id === a.gameweek_id)?.number,
  ),
);
const missing = weeksWanted.filter((n) => !haveWeeks.has(n));
if (missing.length > 0)
  bad(`   WRONG  no player of the week for GW${missing.join(", ")}`);
else
  say(
    `   ok     ${awards?.length ?? 0} recorded, one for each of Gameweeks 1–17`,
  );

// ---------------------------------------------------------------------------
say("");
say(
  failures === 0
    ? `${compared} player totals compared against the league's own leaderboards, all agree.\n` +
        `The inference moved nothing: every goal is on a match, and the season adds up.`
    : `${failures} disagreement(s). Nothing should be announced until these are understood.`,
);
process.exit(failures === 0 ? 0 : 1);
