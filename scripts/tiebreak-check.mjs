/**
 * Tie-resolution verification against the real project.
 *
 * engine-check proves the ranking rules inside a rolled-back transaction, which
 * no HTTP request can see. This one commits a genuine tie and a genuine points
 * deduction, renders both screens, and asserts they actually show — the gap
 * where "nothing to decide today" would quietly pass any smoke test.
 *
 *   node scripts/tiebreak-check.mjs
 *
 * Builds a throwaway stage under the live league using existing clubs, then
 * deletes it. Needs ADMIN_EMAIL / ADMIN_PASSWORD.
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";
import { cleanupOnSignal } from "./lib/cleanup.mjs";
import { BASE, assertOurApp } from "./lib/base-url.mjs";
import { signInCookie } from "./lib/session.mjs";

loadEnv();
assertSafeTarget();
const {
  NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
} = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "ADMIN_EMAIL",
  "ADMIN_PASSWORD",
);

const service = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

let passed = 0;
const failures = [];

function check(name, ok, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function main() {
  const cookie = await signInCookie({
    url: NEXT_PUBLIC_SUPABASE_URL,
    key: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  if (!cookie) throw new Error("could not sign the owner in");

  const { data: season } = await service
    .from("seasons")
    .select("id")
    .eq("status", "active")
    .maybeSingle();
  if (!season) throw new Error("no active season");

  /*
    A league to build the tie in, made here if the live season has none.

    Borrowed from Season 09's seed until that season was emptied, at which
    point this threw before it could build anything. Removed again in the
    `finally` below, alongside the stage.
  */
  let { data: competition } = await service
    .from("competitions")
    .select("id")
    .eq("season_id", season.id)
    .eq("code", "VPL")
    .maybeSingle();

  let madeCompetition = null;
  if (!competition) {
    const stampedSlug = `tiebreak-check-${Date.now().toString(36)}`;
    const { data: made, error } = await service
      .from("competitions")
      .insert({
        season_id: season.id,
        code: "VPL",
        name: "Tiebreak Check",
        slug: stampedSlug,
        format: "round_robin",
      })
      .select("id")
      .single();
    if (error) throw new Error(`could not create a league: ${error.message}`);
    competition = made;
    madeCompetition = made.id;
  }

  const { data: teams } = await service.from("teams").select("id, name").limit(4);
  if (!teams || teams.length < 4) throw new Error("need at least four clubs");
  const [a, b, c, d] = teams;

  let stageId = null;
  // The same cleanup runs on the way out and if the run is interrupted.
  const tidy = async () => {
    if (stageId) await service.from("stages").delete().eq("id", stageId);
    // Only if this run made it — never a league that was already there.
    if (madeCompetition)
      await service.from("competitions").delete().eq("id", madeCompetition);
  };
  cleanupOnSignal(tidy);
  try {
    console.log("\nBuilding a stage where two clubs cannot be separated");

    const { data: stage, error: stageErr } = await service
      .from("stages")
      .select("id")
      .eq("competition_id", competition.id)
      .eq("name", "Tiebreak Check")
      .maybeSingle();
    if (stageErr) throw stageErr;

    if (stage) {
      stageId = stage.id;
    } else {
      const { data: created, error } = await service
        .from("stages")
        .insert({
          competition_id: competition.id,
          name: "Tiebreak Check",
          type: "swiss",
          order: 99,
        })
        .select("id")
        .single();
      if (error) throw error;
      stageId = created.id;
    }

    // b and c never meet and finish identical on points, GD, GF and head-to-head.
    const match = (home, away, hs, as_) => ({
      competition_id: competition.id,
      stage_id: stageId,
      home_team_id: home.id,
      away_team_id: away.id,
      home_score: hs,
      away_score: as_,
      status: "played",
    });
    const { error: matchErr } = await service
      .from("matches")
      .insert([
        match(a, b, 1, 0),
        match(a, c, 1, 0),
        match(b, d, 2, 0),
        match(c, d, 2, 0),
      ]);
    if (matchErr) throw matchErr;

    const { data: rows } = await service
      .from("standings")
      .select("team_id, points, goal_diff, goals_for")
      .eq("stage_id", stageId)
      .in("team_id", [b.id, c.id]);
    check(
      "the two clubs really are level",
      rows?.length === 2 &&
        rows[0].points === rows[1].points &&
        rows[0].goal_diff === rows[1].goal_diff &&
        rows[0].goals_for === rows[1].goals_for,
      JSON.stringify(rows),
    );

    console.log("\nThe admin screen offers the decision");

    const page = async () => {
      await assertOurApp();
      const response = await fetch(`${BASE}/admin/standings`, {
        headers: { cookie },
        cache: "no-store",
      });
      return { status: response.status, body: await response.text() };
    };

    const before = await page();
    check(
      "the tie is listed as needing a decision",
      before.status === 200 &&
        before.body.includes(b.name) &&
        before.body.includes(c.name) &&
        before.body.includes("needs a decision"),
      `status ${before.status}`,
    );

    // The same write the Save button performs.
    const { error: overrideErr } = await service.from("standings_overrides").upsert(
      [
        { stage_id: stageId, group_id: null, team_id: c.id, position: 1 },
        { stage_id: stageId, group_id: null, team_id: b.id, position: 2 },
      ],
      { onConflict: "stage_id,group_id,team_id" },
    );
    check("the decision can be saved", !overrideErr, overrideErr?.message);

    const { data: ranked } = await service
      .from("standings")
      .select("team_id, rank")
      .eq("stage_id", stageId)
      .in("team_id", [b.id, c.id]);
    const rankOf = (id) => ranked?.find((r) => r.team_id === id)?.rank ?? 0;
    check(
      "the table re-ranks immediately",
      rankOf(c.id) < rankOf(b.id),
      `${c.name} ${rankOf(c.id)}, ${b.name} ${rankOf(b.id)}`,
    );

    const after = await page();
    check(
      "the screen shows it as decided",
      after.status === 200 && after.body.includes("decided"),
      `status ${after.status}`,
    );
    // --- points adjustments, on the page ----------------------------------
    // The engine proves the arithmetic; only a rendered page proves a reader
    // is told why the table disagrees with its own W/D/L.
    console.log("\nA points deduction reaches the reader");

    const reason = `Tiebreak check ${Date.now().toString(36)}`;
    const { data: docked, error: dockError } = await service
      .from("standings_adjustments")
      .insert({
        stage_id: stageId,
        group_id: null,
        team_id: a.id,
        points: -5,
        reason,
      })
      .select("id")
      .single();
    check("a deduction can be recorded", !dockError, dockError?.message);

    if (docked) {
      const { data: row } = await service
        .from("standings")
        .select("points, adjustment, total_points")
        .eq("stage_id", stageId)
        .eq("team_id", a.id)
        .single();
      check(
        "the table keeps the points earned and shows a lower total",
        row.adjustment === -5 && row.total_points === row.points - 5,
        JSON.stringify(row),
      );

      const publicPage = await fetch(`${BASE}/standings`, { cache: "no-store" });
      const publicBody = await publicPage.text();
      check(
        "the reason is printed for the public",
        publicBody.includes(reason),
        `status ${publicPage.status}`,
      );
      check(
        "the deduction is marked on the club's points",
        publicBody.includes("-5 points — see below"),
        "no asterisk on the adjusted row",
      );

      const adminAfter = await page("/admin/standings");
      check(
        "the admin screen lists the ruling",
        adminAfter.body.includes(reason) &&
          adminAfter.body.includes("Points adjustments"),
        `status ${adminAfter.status}`,
      );

      await service.from("standings_adjustments").delete().eq("id", docked.id);
      const lifted = await fetch(`${BASE}/standings`, { cache: "no-store" });
      check(
        "lifting it takes the note off the page",
        !(await lifted.text()).includes(reason),
        "the reason outlived the ruling",
      );
    }
  } finally {
    await tidy();
  }

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    for (const failure of failures) console.log(`  - ${failure}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
