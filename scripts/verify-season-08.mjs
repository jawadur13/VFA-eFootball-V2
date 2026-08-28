/**
 * The gate: our tables against the workbook's.
 *
 * Every number on the site is computed. `standings` is rebuilt by the engine
 * from played matches alone — nobody types a points total. The workbook keeps
 * its own tables, written by the league as the season went along.
 *
 * **They have no common cause.** If they agree, club for club, then the engine
 * has reproduced a season it has never seen from the results alone, and the 90
 * scores that had to be decoded out of Excel dates were all decoded correctly.
 * That is better evidence than any test in this repository.
 *
 * GD is the one column not compared: it is `#NAME?` in the workbook, a formula
 * that broke, and a generated column here. GF and GA are compared instead,
 * which is what GD is made of.
 *
 *   node scripts/verify-season-08.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv } from "./lib/env.mjs";
import { readWorkbook } from "./lib/s08.mjs";

loadEnv();
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const ALIASES = { "Destroyers FC": "The Destroyers FC" };
const club = (name) => ALIASES[name] ?? name;

const book = readWorkbook("docs/S08/Season 8 Web Database.xlsx");

/** `Team | P | W | D | L | GF | GA | GD | PTS` */
function readTable(rows) {
  const out = new Map();
  for (const row of rows.slice(1)) {
    const c = row.map((x) => x.trim());
    if (!c[0] || c[0] === "Team") continue;
    out.set(club(c[0]), {
      played: +c[1],
      won: +c[2],
      drawn: +c[3],
      lost: +c[4],
      goals_for: +c[5],
      goals_against: +c[6],
      points: +c[8],
    });
  }
  return out;
}

const { data: season } = await db
  .from("seasons")
  .select("id, name")
  .eq("number", 8)
  .maybeSingle();
if (!season) {
  console.error("No Season 08.");
  process.exit(1);
}

let failures = 0;
let compared = 0;

for (const [code, sheet, stageName] of [
  ["VPL", "VPL Table", "League Stage"],
  ["VCL", "VCL Table", "League Phase"],
]) {
  const theirs = readTable(book[sheet]);

  const { data: rows } = await db
    .from("standings")
    .select(
      "played, won, drawn, lost, goals_for, goals_against, total_points, teams(name), stages!inner(name, competitions!inner(code, season_id))",
    )
    .eq("stages.competitions.season_id", season.id)
    .eq("stages.competitions.code", code)
    .eq("stages.name", stageName);

  /*
    `total_points`, not `points`. A deduction lives in its own column and is
    folded in for display — the raw column is what the matches produced, and
    comparing that against a table that already has the ruling in it made two
    clubs look wrong when they were right.
  */
  const ours = new Map(
    (rows ?? []).map((r) => [r.teams.name, { ...r, points: r.total_points }]),
  );

  console.log(`\n${code} — ${stageName}`);
  if (ours.size === 0) {
    console.log("   nothing computed. Has the import run?");
    failures += 1;
    continue;
  }

  const columns = [
    "played",
    "won",
    "drawn",
    "lost",
    "goals_for",
    "goals_against",
    "points",
  ];
  for (const [name, want] of [...theirs].sort()) {
    const got = ours.get(name);
    if (!got) {
      console.log(`   MISSING  ${name}`);
      failures += 1;
      continue;
    }
    const wrong = columns.filter((k) => got[k] !== want[k]);
    compared += columns.length;
    if (wrong.length === 0) {
      console.log(
        `   ok       ${name.padEnd(24)} P${String(want.played).padStart(2)}  ${String(want.points).padStart(2)} pts`,
      );
    } else {
      failures += wrong.length;
      console.log(
        `   WRONG    ${name.padEnd(24)} ` +
          wrong.map((k) => `${k}: ours ${got[k]} vs theirs ${want[k]}`).join(", "),
      );
    }
  }

  const extra = [...ours.keys()].filter((n) => !theirs.has(n));
  if (extra.length > 0) {
    console.log(`   EXTRA in ours: ${extra.join(", ")}`);
    failures += extra.length;
  }
}

/*
  And the bracket, which the tables cannot check.

  The two supermatches are the whole reason the schema grew a column, so the
  thing worth asserting is the thing they decided: who reached the Final.
*/
const { data: knockout } = await db
  .from("matches")
  .select(
    "id, home_score, away_score, is_two_legged, decider_match_id, home:home_team_id(name), away:away_team_id(name), winner:winner_team_id(name), rounds!inner(label), stages!inner(competitions!inner(code, season_id))",
  )
  .eq("stages.competitions.season_id", season.id)
  .eq("stages.competitions.code", "VCL")
  .eq("is_two_legged", true);

console.log("\nVCL — the ties");
for (const tie of knockout ?? []) {
  const level = tie.home_score === tie.away_score;
  console.log(
    `   ${tie.rounds.label.padEnd(22)} ${tie.home.name} ${tie.home_score}–${tie.away_score} ${tie.away.name}` +
      `   → ${tie.winner?.name ?? "NO WINNER"}${level ? "  (level, settled by a supermatch)" : ""}`,
  );
  if (!tie.winner) {
    console.log(`      a tie with no winner is a bracket that cannot advance`);
    failures += 1;
  }
  if (level && !tie.decider_match_id) {
    console.log(`      level and no decider recorded`);
    failures += 1;
  }
}

/*
  And the legs, which are matches now (0025).

  The tables above cannot see this: the cup's knockout has no table. What is
  checked here is the thing that was wrong before — that every tie is made of
  two real matches, each in its own Gameweek, and that the aggregate is the sum
  of the two rather than a third result standing beside them.
*/
console.log("");
console.log("VCL — the legs");
const { data: legRows } = await db
  .from("matches")
  .select(
    "id, leg, tie_id, home_score, away_score, status, gameweeks(number), home:home_team_id(name), away:away_team_id(name)",
  )
  .not("tie_id", "is", null);

const byTie = new Map();
for (const leg of legRows ?? []) {
  const list = byTie.get(leg.tie_id) ?? [];
  list.push(leg);
  byTie.set(leg.tie_id, list);
}

for (const tie of knockout ?? []) {
  const legs = (byTie.get(tie.id) ?? []).sort((a, b) => a.leg - b.leg);
  const label = `${tie.rounds.label} · ${tie.home.name} v ${tie.away.name}`;

  if (legs.length !== 2) {
    console.log(`   WRONG    ${label}: ${legs.length} leg(s), not 2`);
    failures += 1;
    continue;
  }

  const [one, two] = legs;

  // Venues swap. Leg 1 is the tie's own way round.
  const sided =
    one.home.name === tie.home.name &&
    one.away.name === tie.away.name &&
    two.home.name === tie.away.name &&
    two.away.name === tie.home.name;

  // Each leg in its own Gameweek, the second after the first.
  const weeks = [one.gameweeks?.number, two.gameweeks?.number];
  const spaced = weeks[0] !== null && weeks[1] === weeks[0] + 1;

  // The aggregate is the sum, read by club rather than by side.
  const forTieHome = one.home_score + two.away_score;
  const forTieAway = one.away_score + two.home_score;
  const sums = forTieHome === tie.home_score && forTieAway === tie.away_score;

  if (sided && spaced && sums) {
    console.log(
      `   ok       ${label.padEnd(52)} GW${weeks[0]} ${one.home_score}–${one.away_score}, ` +
        `GW${weeks[1]} ${two.home_score}–${two.away_score}`,
    );
  } else {
    failures += 1;
    console.log(
      `   WRONG    ${label}` +
        (sided ? "" : "  · the legs are not the tie's clubs, swapped") +
        (spaced ? "" : `  · Gameweeks ${weeks[0]} and ${weeks[1]} are not consecutive`) +
        (sums
          ? ""
          : `  · legs sum to ${forTieHome}–${forTieAway}, the tie says ${tie.home_score}–${tie.away_score}`),
    );
  }
}

/*
  What the site will say it has.

  Every leg is a game and every tie is not, so this is the number `/records`
  prints — and the number that was six short of the football for as long as the
  legs were somewhere other than `matches`.
*/
const { count: gamesPlayed } = await db
  .from("matches")
  .select("id", { count: "exact", head: true })
  .eq("is_two_legged", false)
  .eq("status", "played");
console.log("");
console.log(`   ${gamesPlayed} played matches across every season — what /records counts`);

const finalists = new Set(
  (knockout ?? [])
    .filter((t) => t.rounds.label === "Semi Final")
    .map((t) => t.winner?.name),
);
const expected = new Set(["Dream Fail Team", "NR Elite"]);
const sameFinalists =
  finalists.size === 2 && [...expected].every((n) => finalists.has(n));
console.log(
  `\n   semi-final winners: ${[...finalists].join(" and ")} — ${sameFinalists ? "the two clubs in the Final ✓" : "NOT the two in the Final ✗"}`,
);
if (!sameFinalists) failures += 1;

console.log(
  failures === 0
    ? `\n${compared} table figures compared, all agree. The engine reproduced Season 8.`
    : `\n${failures} disagreement(s). Nothing should be announced until these are understood.`,
);
process.exit(failures === 0 ? 0 : 1);
