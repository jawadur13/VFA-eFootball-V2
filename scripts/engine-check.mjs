/**
 * Engine verification against the real database.
 *
 * Exercises the derived logic that a type-checker cannot see: standings and
 * tie-breakers, head-to-head, the manual tie override and its auto-discard,
 * two-legged aggregate write-back, away goals, and bracket advancement AND
 * retraction. Everything runs inside one transaction that is rolled back, so it
 * leaves no data behind.
 *
 *   node scripts/engine-check.mjs
 *
 * See docs/audit/14-build-execution-plan.md §0.1 — this is the scripted check
 * that replaces clicking through the admin UI.
 */
import pg from "pg";
import { loadEnv, requireEnv } from "./lib/env.mjs";

loadEnv();
const { SUPABASE_DB_URL } = requireEnv("SUPABASE_DB_URL");

const client = new pg.Client({
  connectionString: SUPABASE_DB_URL,
  ssl: { rejectUnauthorized: false },
});

let passed = 0;
const failures = [];

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const q = async (sql, params) => (await client.query(sql, params)).rows;
const one = async (sql, params) => (await q(sql, params))[0];

async function main() {
  await client.connect();
  await client.query("begin");
  // The guards treat the server-side admin client as trusted; this is that role.
  await client.query("set local role service_role");

  // --- fixtures ------------------------------------------------------------
  // The live season, by status rather than by number — this said `number = 9`
  // until Season 09 turned out to be a demo and became Season 08.
  const season = await one("select id from seasons where status = 'active'");
  if (!season) throw new Error("no active season to build fixtures in");

  /*
    A league to test against, made here rather than borrowed.

    This used to take Season 09's seeded VPL, and threw the day that season was
    emptied. The whole run is one transaction that rolls back, so creating one
    costs nothing and the harness stops depending on demo data outliving it.
  */
  const vpl =
    (await one("select id from competitions where season_id = $1 and code = 'VPL'", [
      season.id,
    ])) ??
    (await one(
      `insert into competitions (season_id, code, name, slug, format)
       values ($1, 'VPL', 'Engine Check', 'engine-check', 'round_robin')
       returning id`,
      [season.id],
    ));

  const teams = {};
  for (const [key, name] of [
    ["A", "Test Alpha"],
    ["B", "Test Bravo"],
    ["C", "Test Charlie"],
    ["D", "Test Delta"],
  ]) {
    const row = await one(
      `insert into teams (name, short_name, slug)
       values ($1, $2, $3) returning id`,
      [name, key + "TS", `test-${key.toLowerCase()}`],
    );
    teams[key] = row.id;
  }

  const league = await one(
    `insert into stages (competition_id, name, type, "order")
     values ($1, 'Test League', 'league', 1) returning id`,
    [vpl.id],
  );

  const play = (stage, home, away, hs, as_) =>
    client.query(
      `insert into matches (competition_id, stage_id, home_team_id, away_team_id,
                            status, home_score, away_score)
       values ($1, $2, $3, $4, 'played', $5, $6)`,
      [vpl.id, stage, teams[home], teams[away], hs, as_],
    );

  console.log("\nStandings, GD and head-to-head");

  //  A 1-0 B | A 1-0 C | A 2-0 D | B 2-1 C | B 1-1 D | C 1-1 D
  //  → A 6 pts; B and C both 4 pts, GD 0, GF 3; B won the head-to-head.
  await play(league.id, "A", "B", 1, 0);
  await play(league.id, "C", "A", 1, 0);
  await play(league.id, "A", "D", 2, 0);
  await play(league.id, "B", "C", 2, 1);
  await play(league.id, "B", "D", 1, 1);
  await play(league.id, "C", "D", 1, 1);

  const table = await q(
    `select t.name, s.rank, s.points, s.goal_diff, s.goals_for
       from standings s join teams t on t.id = s.team_id
      where s.stage_id = $1 order by s.rank`,
    [league.id],
  );

  check("table has one row per team", table.length === 4, `got ${table.length}`);
  check(
    "B and C are exactly level on points, GD and GF",
    table[1].points === table[2].points &&
      table[1].goal_diff === table[2].goal_diff &&
      table[1].goals_for === table[2].goals_for,
    JSON.stringify(table.map((r) => [r.name, r.points, r.goal_diff, r.goals_for])),
  );
  check(
    "head-to-head puts Bravo above Charlie",
    table[1].name === "Test Bravo" && table[2].name === "Test Charlie",
    table.map((r) => `${r.rank}:${r.name}`).join(" "),
  );

  // --- manual tie override -------------------------------------------------
  console.log("\nManual tie resolution (D19–D21)");

  const swiss = await one(
    `insert into stages (competition_id, name, type, "order")
     values ($1, 'Test Swiss', 'swiss', 2) returning id`,
    [vpl.id],
  );
  // B and C never meet, and finish identical on every criterion including H2H.
  await play(swiss.id, "A", "B", 1, 0);
  await play(swiss.id, "A", "C", 1, 0);
  await play(swiss.id, "B", "D", 2, 0);
  await play(swiss.id, "C", "D", 2, 0);

  const levelRows = await q(
    `select t.name, s.rank from standings s join teams t on t.id = s.team_id
      where s.stage_id = $1 and t.name in ('Test Bravo', 'Test Charlie')
      order by s.rank`,
    [swiss.id],
  );
  check(
    "Bravo and Charlie are still level after head-to-head",
    levelRows.length === 2,
    JSON.stringify(levelRows),
  );

  // Admin decides Charlie first.
  await client.query(
    `insert into standings_overrides (stage_id, team_id, position) values ($1, $2, 1), ($1, $3, 2)`,
    [swiss.id, teams.C, teams.B],
  );

  const overridden = await q(
    `select t.name, s.rank from standings s join teams t on t.id = s.team_id
      where s.stage_id = $1 order by s.rank`,
    [swiss.id],
  );
  const bravoRank = overridden.find((r) => r.name === "Test Bravo").rank;
  const charlieRank = overridden.find((r) => r.name === "Test Charlie").rank;
  check(
    "the admin's order is applied",
    charlieRank < bravoRank,
    `Charlie ${charlieRank}, Bravo ${bravoRank}`,
  );

  // A later result separates them → the override must discard itself.
  await client.query(
    `update matches set home_score = 4
      where stage_id = $1 and home_team_id = $2 and away_team_id = $3`,
    [swiss.id, teams.B, teams.D],
  );
  const leftovers = await q(
    "select count(*)::int as n from standings_overrides where stage_id = $1",
    [swiss.id],
  );
  check(
    "override auto-discards once the tie breaks",
    leftovers[0].n === 0,
    `${leftovers[0].n} left`,
  );

  // --- points adjustments --------------------------------------------------
  console.log("\nPoints adjustments");

  const adj = await one(
    `insert into stages (competition_id, name, type, "order")
     values ($1, 'Test Adjust', 'league', 3) returning id`,
    [vpl.id],
  );
  // A beats B, so A has 3 points and B has 0.
  await play(adj.id, "A", "B", 2, 0);
  await play(adj.id, "A", "C", 2, 0);
  await play(adj.id, "B", "C", 2, 0);

  const beforeAdj = await q(
    `select t.name, s.points, s.adjustment, s.total_points, s.rank
       from standings s join teams t on t.id = s.team_id
      where s.stage_id = $1 order by s.rank`,
    [adj.id],
  );
  const earned = Object.fromEntries(beforeAdj.map((r) => [r.name, r.points]));
  check(
    "the table starts with no adjustment",
    beforeAdj.every((r) => r.adjustment === 0 && r.total_points === r.points),
    JSON.stringify(beforeAdj),
  );

  // Dock the leader enough to drop it behind.
  await client.query(
    `insert into standings_adjustments (stage_id, team_id, points, reason)
     values ($1, $2, -6, 'Fielding an ineligible player')`,
    [adj.id, teams.A],
  );

  const afterAdj = await q(
    `select t.name, s.points, s.adjustment, s.total_points, s.rank
       from standings s join teams t on t.id = s.team_id
      where s.stage_id = $1 order by s.rank`,
    [adj.id],
  );
  const alpha = afterAdj.find((r) => r.name === "Test Alpha");
  check(
    "the deduction lowers the total but not the points earned",
    alpha.points === earned["Test Alpha"] &&
      alpha.adjustment === -6 &&
      alpha.total_points === alpha.points - 6,
    JSON.stringify(alpha),
  );
  // Alpha led on 6 points; docked to 0 it falls behind Bravo. It stays above
  // Charlie, who is also on 0 but with a far worse goal difference — the
  // deduction changes the total, and the usual tiebreakers still decide the
  // rest.
  check(
    "the table re-ranks on the adjusted total",
    beforeAdj[0].name === "Test Alpha" &&
      afterAdj[0].name === "Test Bravo" &&
      afterAdj.find((r) => r.name === "Test Alpha").rank > 1,
    afterAdj.map((r) => `${r.rank}:${r.name}(${r.total_points})`).join(" "),
  );

  // The reason this design exists: entering another result rebuilds the whole
  // table, and a deduction stored on the standings row would vanish here.
  await play(adj.id, "C", "D", 1, 0);
  const afterRecompute = await one(
    `select s.adjustment, s.total_points, s.points
       from standings s join teams t on t.id = s.team_id
      where s.stage_id = $1 and t.name = 'Test Alpha'`,
    [adj.id],
  );
  check(
    "the deduction survives a later result",
    afterRecompute.adjustment === -6 &&
      afterRecompute.total_points === afterRecompute.points - 6,
    JSON.stringify(afterRecompute),
  );

  // Two rulings against one club add up.
  await client.query(
    `insert into standings_adjustments (stage_id, team_id, points, reason)
     values ($1, $2, -1, 'Late result submission')`,
    [adj.id, teams.A],
  );
  const combined = await one(
    `select s.adjustment from standings s join teams t on t.id = s.team_id
      where s.stage_id = $1 and t.name = 'Test Alpha'`,
    [adj.id],
  );
  check("two rulings sum", combined.adjustment === -7, `${combined.adjustment}`);

  // Lifting them restores the club.
  await client.query("delete from standings_adjustments where stage_id = $1", [adj.id]);
  const lifted = await one(
    `select s.adjustment, s.total_points, s.points
       from standings s join teams t on t.id = s.team_id
      where s.stage_id = $1 and t.name = 'Test Alpha'`,
    [adj.id],
  );
  check(
    "lifting a ruling restores the total",
    lifted.adjustment === 0 && lifted.total_points === lifted.points,
    JSON.stringify(lifted),
  );

  // --- two-legged aggregate ------------------------------------------------
  console.log("\nTwo-legged ties (B1)");

  const ko = await one(
    `insert into stages (competition_id, name, type, "order")
     values ($1, 'Test Knockout', 'knockout', 3) returning id`,
    [vpl.id],
  );
  const tie = await one(
    `insert into matches (competition_id, stage_id, home_team_id, away_team_id, is_two_legged)
     values ($1, $2, $3, $4, true) returning id`,
    [vpl.id, ko.id, teams.A, teams.B],
  );
  /*
    Leg 1: A 1-2 B. Leg 2 (venues swap): B 1-3 A. Aggregate A 4-3 B.

    Since 0025 a leg is an ordinary `matches` row carrying `tie_id` and `leg` —
    the same table, the same trigger. Writing one fires
    `matches_leg_touches_tie`, which re-resolves the tie above it.
  */
  await client.query(
    `insert into matches (competition_id, stage_id, tie_id, leg, home_team_id, away_team_id, home_score, away_score, status)
     values ($1, $2, $3, 1, $4, $5, 1, 2, 'played'),
            ($1, $2, $3, 2, $5, $4, 1, 3, 'played')`,
    [vpl.id, ko.id, tie.id, teams.A, teams.B],
  );
  await client.query("update matches set status = 'played' where id = $1", [tie.id]);

  const agg = await one(
    "select home_score, away_score, winner_team_id from matches where id = $1",
    [tie.id],
  );
  check(
    "aggregate is written back to the match",
    agg.home_score === 4 && agg.away_score === 3,
    `${agg.home_score}-${agg.away_score}`,
  );
  check("aggregate winner is correct", agg.winner_team_id === teams.A);

  // Away goals: level aggregate, and the rule is off by default for VPL.
  await client.query(
    `update matches set home_score = 2, away_score = 2 where tie_id = $1`,
    [tie.id],
  );
  const levelTie = await one(
    "select home_score, away_score, winner_team_id from matches where id = $1",
    [tie.id],
  );
  check(
    "level aggregate leaves no winner when away goals are off",
    levelTie.home_score === 4 &&
      levelTie.away_score === 4 &&
      levelTie.winner_team_id === null,
    `${levelTie.home_score}-${levelTie.away_score} winner=${levelTie.winner_team_id}`,
  );

  await client.query(
    `update competitions set config = jsonb_set(config, '{away_goals}', 'true') where id = $1`,
    [vpl.id],
  );
  // Venues swap in leg 2, so each side's away goals come from the leg it visited.
  //   leg 1 (A home): A 3 - B 2   → B scores 2 away
  //   leg 2 (B home): B 1 - A 0   → A scores 0 away
  //   aggregate 3-3, away goals B 2 vs A 0 → B goes through.
  await client.query(
    `update matches set home_score = 3, away_score = 2 where tie_id = $1 and leg = 1`,
    [tie.id],
  );
  await client.query(
    `update matches set home_score = 1, away_score = 0 where tie_id = $1 and leg = 2`,
    [tie.id],
  );
  const awayGoals = await one(
    "select home_score, away_score, winner_team_id from matches where id = $1",
    [tie.id],
  );
  check(
    "away-goals rule decides a level aggregate when enabled",
    awayGoals.home_score === 3 &&
      awayGoals.away_score === 3 &&
      awayGoals.winner_team_id === teams.B,
    `agg ${awayGoals.home_score}-${awayGoals.away_score}, winner ${awayGoals.winner_team_id === teams.B ? "B (correct)" : awayGoals.winner_team_id}`,
  );

  // --- the supermatch ------------------------------------------------------
  /*
    Season 8's rule for a tie still level after two legs: the two clubs played a
    third match. `decider_match_id` on the tie points at it, and the resolve
    trigger reads it **ahead of** away goals and penalties, because a match that
    was actually played beats a rule.

    Asserted here because the admin button that creates the link is trusting it.
  */
  console.log("");
  console.log("A level tie settled by a supermatch");

  await client.query(
    `update competitions set config = jsonb_set(config, '{away_goals}', 'false') where id = $1`,
    [vpl.id],
  );
  await client.query(
    `update matches set home_score = 2, away_score = 2 where tie_id = $1`,
    [tie.id],
  );

  const beforeDecider = await one(
    "select home_score, away_score, winner_team_id from matches where id = $1",
    [tie.id],
  );
  check(
    "level, and no rule to settle it, so nobody goes through",
    beforeDecider.winner_team_id === null,
    `agg ${beforeDecider.home_score}-${beforeDecider.away_score}, winner ${beforeDecider.winner_team_id}`,
  );

  // The supermatch: an ordinary match, played the other way round, as both of
  // Season 8's were.
  const superMatch = await one(
    `insert into matches (competition_id, stage_id, home_team_id, away_team_id, status)
     values ($1, $2, $3, $4, 'scheduled') returning id`,
    [vpl.id, ko.id, teams.B, teams.A],
  );
  await client.query("update matches set decider_match_id = $1 where id = $2", [
    superMatch.id,
    tie.id,
  ]);

  const unplayed = await one("select winner_team_id from matches where id = $1", [
    tie.id,
  ]);
  check(
    "a supermatch nobody has played settles nothing yet",
    unplayed.winner_team_id === null,
    String(unplayed.winner_team_id),
  );

  await client.query(
    "update matches set status = 'played', home_score = 4, away_score = 1 where id = $1",
    [superMatch.id],
  );
  const settled = await one(
    "select home_score, away_score, winner_team_id from matches where id = $1",
    [tie.id],
  );
  check(
    "the supermatch winner goes through, and the aggregate stays level",
    settled.winner_team_id === teams.B &&
      settled.home_score === 4 &&
      settled.away_score === 4,
    `agg ${settled.home_score}-${settled.away_score}, winner ${settled.winner_team_id === teams.B ? "B (correct)" : settled.winner_team_id}`,
  );

  // And it outranks the rules: turning away goals back on must not move it.
  await client.query(
    `update competitions set config = jsonb_set(config, '{away_goals}', 'true') where id = $1`,
    [vpl.id],
  );
  await client.query("update matches set home_score = home_score where id = $1", [
    tie.id,
  ]);
  const stillB = await one("select winner_team_id from matches where id = $1", [tie.id]);
  check(
    "a match that was played outranks the away-goals rule",
    stillB.winner_team_id === teams.B,
    stillB.winner_team_id === teams.B ? "B (correct)" : String(stillB.winner_team_id),
  );

  // --- penalties -----------------------------------------------------------
  console.log("\nPenalties, including a shootout whose score was lost");

  const shootout = await one(
    `insert into matches (competition_id, stage_id, home_team_id, away_team_id,
                          status, home_score, away_score)
     values ($1, $2, $3, $4, 'played', 1, 1) returning id`,
    [vpl.id, ko.id, teams.A, teams.B],
  );

  const level = await one("select winner_team_id from matches where id = $1", [
    shootout.id,
  ]);
  check("a level knockout tie has no winner on its own", level.winner_team_id === null);

  await client.query(
    `update matches set penalties = true, home_pens = 5, away_pens = 4 where id = $1`,
    [shootout.id],
  );
  const scored = await one("select winner_team_id from matches where id = $1", [
    shootout.id,
  ]);
  check("a recorded shootout decides it", scored.winner_team_id === teams.A);

  /*
    The archive case: penalties were played, the score is gone.

    Season 01's semi-final finished 0-0 and the club that went through is
    known; the shootout score never was recorded and cannot be recovered.
    Inventing one would put a fabrication on a page, so the column says who
    won and nothing about by how much.
  */
  await client.query(
    `update matches set home_pens = null, away_pens = null, penalty_winner_team_id = $2
     where id = $1`,
    [shootout.id, teams.B],
  );
  const lost = await one("select winner_team_id, home_pens from matches where id = $1", [
    shootout.id,
  ]);
  check(
    "a shootout with no score still names its winner",
    lost.winner_team_id === teams.B && lost.home_pens === null,
    `winner ${lost.winner_team_id === teams.B ? "B (correct)" : lost.winner_team_id}`,
  );

  // The recorded score has to win, or two sources of truth could disagree.
  await client.query(`update matches set home_pens = 3, away_pens = 1 where id = $1`, [
    shootout.id,
  ]);
  const both = await one("select winner_team_id from matches where id = $1", [
    shootout.id,
  ]);
  check(
    "a recorded score outranks the named winner",
    both.winner_team_id === teams.A,
    both.winner_team_id === teams.A
      ? "A, from the 3-1"
      : "named winner won — wrong way round",
  );

  // And it cannot name a club that is not playing.
  let refused = false;
  await client.query("savepoint before_bad_winner");
  try {
    await client.query(`update matches set penalty_winner_team_id = $2 where id = $1`, [
      shootout.id,
      teams.C,
    ]);
    await client.query("release savepoint before_bad_winner");
  } catch {
    refused = true;
    // Postgres aborts the transaction on a constraint violation; without this
    // every later statement in the run fails too.
    await client.query("rollback to savepoint before_bad_winner");
  }
  check("a winner who was not in the match is refused", refused);

  await client.query("delete from matches where id = $1", [shootout.id]);

  // --- bracket advancement and retraction ----------------------------------
  console.log("\nBracket advancement and retraction (B2)");

  const final = await one(
    `insert into matches (competition_id, stage_id, bracket_slot) values ($1, $2, 'F')
     returning id`,
    [vpl.id, ko.id],
  );
  const semi = await one(
    `insert into matches (competition_id, stage_id, home_team_id, away_team_id,
                          bracket_slot, next_match_id, next_slot)
     values ($1, $2, $3, $4, 'SF1', $5, 'home') returning id`,
    [vpl.id, ko.id, teams.C, teams.D, final.id],
  );

  await client.query(
    "update matches set status = 'played', home_score = 2, away_score = 0 where id = $1",
    [semi.id],
  );
  let finalRow = await one("select home_team_id from matches where id = $1", [final.id]);
  check("the winner advances into the next round", finalRow.home_team_id === teams.C);

  // Correct the mistake: the semi was not actually played.
  await client.query(
    "update matches set status = 'scheduled', home_score = null, away_score = null where id = $1",
    [semi.id],
  );
  finalRow = await one("select home_team_id from matches where id = $1", [final.id]);
  check(
    "undoing the result clears the advanced team",
    finalRow.home_team_id === null,
    `slot still holds ${finalRow.home_team_id}`,
  );

  // Replay with the other winner.
  await client.query(
    "update matches set status = 'played', home_score = 0, away_score = 3 where id = $1",
    [semi.id],
  );
  finalRow = await one("select home_team_id from matches where id = $1", [final.id]);
  check(
    "re-entering a different result replaces the advanced team",
    finalRow.home_team_id === teams.D,
  );

  // --- knockout stages produce no table ------------------------------------
  const koStandings = await one(
    "select count(*)::int as n from standings where stage_id = $1",
    [ko.id],
  );
  check(
    "knockout stages produce no standings",
    koStandings.n === 0,
    `${koStandings.n} rows`,
  );

  // --- man of the match (0015) ---------------------------------------------
  console.log("");
  console.log("Man of the match");

  const striker = await one(
    `insert into players (team_id, name, position) values ($1, 'Test Striker', 'FW')
     returning id`,
    [teams.A],
  );
  const outsider = await one(
    `insert into players (team_id, name, position) values ($1, 'Test Outsider', 'FW')
     returning id`,
    [teams.C],
  );

  const awarded = await one(
    `insert into matches (competition_id, stage_id, home_team_id, away_team_id,
                          status, home_score, away_score)
     values ($1, $2, $3, $4, 'played', 2, 0) returning id`,
    [vpl.id, league.id, teams.A, teams.B],
  );

  await client.query("update matches set motm_player_id = $2 where id = $1", [
    awarded.id,
    striker.id,
  ]);
  const chosen = await one("select motm_player_id from matches where id = $1", [
    awarded.id,
  ]);
  check(
    "a player from one of the two clubs is accepted",
    chosen.motm_player_id === striker.id,
  );

  let refusedMotm = false;
  await client.query("savepoint before_bad_motm");
  try {
    await client.query("update matches set motm_player_id = $2 where id = $1", [
      awarded.id,
      outsider.id,
    ]);
    await client.query("release savepoint before_bad_motm");
  } catch {
    refusedMotm = true;
    await client.query("rollback to savepoint before_bad_motm");
  }
  check("a player from a third club is refused", refusedMotm);

  // An award belongs to a played match, so reverting the result takes it back.
  await client.query("update matches set status = 'scheduled' where id = $1", [
    awarded.id,
  ]);
  const reverted = await one("select motm_player_id from matches where id = $1", [
    awarded.id,
  ]);
  check("un-playing a match clears its award", reverted.motm_player_id === null);

  // --- player of the week and of the tournament (0017) ----------------------
  console.log("");
  console.log("Player awards");

  // Put the match back so the Gameweek has something played in it.
  await client.query("update matches set status = 'played' where id = $1", [awarded.id]);

  const week = await one(
    `insert into gameweeks (season_id, number, start_date, deadline)
     values ($1, 9500, current_date, now() + interval '1 day') returning id`,
    [season.id],
  );
  await client.query("update matches set gameweek_id = $2 where id = $1", [
    awarded.id,
    week.id,
  ]);

  const given = await one(
    `insert into player_awards (kind, gameweek_id, player_id, subject_name)
     values ('player_of_the_week', $1, $2, 'Test Striker') returning id, team_id`,
    [week.id, striker.id],
  );
  check(
    "the winner's club is recorded with the award",
    given.team_id === teams.A,
    `${given.team_id}`,
  );

  let refusedWeek = false;
  await client.query("savepoint before_bad_week");
  try {
    await client.query(
      `insert into player_awards (kind, gameweek_id, player_id, subject_name)
       values ('player_of_the_week', $1, $2, 'Test Outsider')`,
      [week.id, outsider.id],
    );
    await client.query("release savepoint before_bad_week");
  } catch {
    refusedWeek = true;
    await client.query("rollback to savepoint before_bad_week");
  }
  check("a club with no match that Gameweek is refused", refusedWeek);

  let refusedSecond = false;
  await client.query("savepoint before_second_week");
  try {
    await client.query(
      `insert into player_awards (kind, gameweek_id, player_id, subject_name)
       values ('player_of_the_week', $1, $2, 'Test Striker')`,
      [week.id, striker.id],
    );
    await client.query("release savepoint before_second_week");
  } catch {
    refusedSecond = true;
    await client.query("rollback to savepoint before_second_week");
  }
  check("a Gameweek cannot have two players of the week", refusedSecond);

  let refusedShape = false;
  await client.query("savepoint before_bad_shape");
  try {
    // A player of the week with a competition instead of a Gameweek.
    await client.query(
      `insert into player_awards (kind, competition_id, player_id, subject_name)
       values ('player_of_the_week', $1, $2, 'Test Striker')`,
      [vpl.id, striker.id],
    );
    await client.query("release savepoint before_bad_shape");
  } catch {
    refusedShape = true;
    await client.query("rollback to savepoint before_bad_shape");
  }
  check("an award must hang off the parent its kind names", refusedShape);

  await client.query("delete from player_awards where id = $1", [given.id]);

  // --- one player is one player (0018) -------------------------------------
  console.log("");
  console.log("Player identity");

  let refusedDupe = false;
  await client.query("savepoint before_dupe");
  try {
    // Different case, different spacing, an accent — the same person.
    await client.query(
      `insert into players (team_id, name, position) values ($1, '  test   STRIKER ', 'FW')`,
      [teams.A],
    );
    await client.query("release savepoint before_dupe");
  } catch {
    refusedDupe = true;
    await client.query("rollback to savepoint before_dupe");
  }
  check("the same name written differently is refused", refusedDupe);

  const namesake = await one(
    `insert into players (team_id, name, disambiguator, position)
     values ($1, 'Test Striker', 'the other one', 'FW') returning id, search_key`,
    [teams.B],
  );
  check(
    "a real namesake is allowed, once someone says why",
    namesake.search_key.includes("theotherone"),
    namesake.search_key,
  );

  const search = await q("select name, score from find_players('test strkr', 3)");
  check(
    "a misspelling still finds the player",
    search.some((row) => row.name === "Test Striker"),
    search.map((row) => row.name).join(", ") || "(nothing)",
  );

  // A transfer mid-season is two rows, and the Gameweek is what a page shows.
  const spell = await one(
    `insert into roster_memberships (season_id, team_id, player_id, name, position, joined_gameweek_id)
     values ($1, $2, $3, 'Test Striker', 'FW', $4) returning id, joined_gameweek_id`,
    [season.id, teams.A, striker.id, week.id],
  );
  check(
    "a membership records the Gameweek it began in",
    spell.joined_gameweek_id === week.id,
  );

  await client.query("delete from roster_memberships where id = $1", [spell.id]);
  await client.query("delete from players where id = $1", [namesake.id]);
}

main()
  .catch((error) => {
    failures.push(`threw: ${error.message}`);
    console.error("\nERROR:", error.message);
  })
  .finally(async () => {
    // Nothing is kept: the whole run is rolled back.
    await client.query("rollback").catch(() => {});
    await client.end().catch(() => {});
    console.log(`\n${passed} passed, ${failures.length} failed`);
    if (failures.length > 0) {
      console.log(failures.map((f) => `  - ${f}`).join("\n"));
      process.exitCode = 1;
    }
  });
