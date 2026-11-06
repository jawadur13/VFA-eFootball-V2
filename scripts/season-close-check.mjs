/**
 * Season close & reopen verification against the real project.
 *
 * The close action's correctness is almost entirely about *ordering*: every
 * write that belongs to a season has to land while the season is still open,
 * because the moment it is `completed` the database lock refuses. That cannot
 * be proved by reading the code, so this replays the same sequence through
 * PostgREST with the owner's JWT on a throwaway season and asserts both
 * directions — the writes succeed before, and fail after.
 *
 *   node scripts/season-close-check.mjs
 *
 * Needs ADMIN_EMAIL / ADMIN_PASSWORD (the owner). Creates a season numbered
 * 9000+ and removes everything it made.
 * See docs/audit/14-build-execution-plan.md §0.1 and 07-spec-multi-season-archive.md §3.
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";
import { cleanupOnSignal } from "./lib/cleanup.mjs";
import { BASE, assertOurApp } from "./lib/base-url.mjs";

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

const anon = () =>
  createClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

const PASSWORD = "CloseCheck!2026x";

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
  const stamp = Date.now();
  const number = 9000 + (stamp % 900);
  const slug = `close-check-${stamp.toString(36)}`;
  const cleanup = { seasonId: null, userId: null };

  const owner = anon();
  {
    const { error } = await owner.auth.signInWithPassword({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });
    if (error) throw new Error(`owner sign-in failed: ${error.message}`);
  }

  // Two real clubs, so the fixture and the snapshot have something to point at.
  const { data: teams } = await service
    .from("teams")
    .select("id, name, short_name, logo_url, manager_id")
    .limit(2);
  if (!teams || teams.length < 2)
    throw new Error("need at least two clubs in the database");

  // The same cleanup runs on the way out and if the run is interrupted.
  const tidy = async () => {
    if (cleanup.seasonId) {
      // Reopen before deleting: cascading deletes run the lock trigger too.
      await service.from("seasons").update({ status: "upcoming" }).eq("id", cleanup.seasonId);
      await service.from("seasons").delete().eq("id", cleanup.seasonId);
    }
    if (cleanup.userId) await service.auth.admin.deleteUser(cleanup.userId);
  };
  cleanupOnSignal(tidy);
  try {
    console.log("\nSetting up a throwaway season");

    const { data: season, error: seasonErr } = await owner
      .from("seasons")
      .insert({ number, name: `Close Check ${number}`, slug, status: "upcoming" })
      .select("id")
      .single();
    if (seasonErr) throw new Error(`could not create season: ${seasonErr.message}`);
    cleanup.seasonId = season.id;
    check("owner can create a season", true);

    const { data: competition, error: compErr } = await owner
      .from("competitions")
      .insert({
        season_id: season.id,
        code: "VPL",
        name: "Close Check League",
        slug: `${slug}-league`,
        format: "round_robin",
      })
      .select("id")
      .single();
    if (compErr) throw new Error(`could not create competition: ${compErr.message}`);

    const { data: stage, error: stageErr } = await owner
      .from("stages")
      .insert({ competition_id: competition.id, name: "League", type: "league", order: 1 })
      .select("id")
      .single();
    if (stageErr) throw new Error(`could not create stage: ${stageErr.message}`);

    const { data: match, error: matchErr } = await owner
      .from("matches")
      .insert({
        competition_id: competition.id,
        stage_id: stage.id,
        home_team_id: teams[0].id,
        away_team_id: teams[1].id,
        status: "scheduled",
      })
      .select("id")
      .single();
    if (matchErr) throw new Error(`could not create match: ${matchErr.message}`);

    // --- the close sequence, in the action's order --------------------------
    console.log("\nClosing, in the order the action writes");

    const { error: awardErr } = await owner.from("season_awards").insert({
      season_id: season.id,
      competition_id: competition.id,
      kind: "champion",
      team_id: teams[0].id,
      subject_name: teams[0].name,
    });
    check("awards can be written while the season is open", !awardErr, awardErr?.message);

    const { error: snapErr } = await owner.from("season_team_snapshots").insert({
      season_id: season.id,
      team_id: teams[0].id,
      name: teams[0].name,
      short_name: teams[0].short_name,
      logo_url: teams[0].logo_url,
      manager_id: teams[0].manager_id,
      manager_name: null,
    });
    check("club snapshots can be written", !snapErr, snapErr?.message);

    const { error: compCloseErr } = await owner
      .from("competitions")
      .update({ status: "completed", champion_team_id: teams[0].id })
      .eq("id", competition.id);
    check(
      "competitions can be completed before the season is",
      !compCloseErr,
      compCloseErr?.message,
    );

    const { error: closeErr } = await owner
      .from("seasons")
      .update({
        status: "completed",
        closed_at: new Date().toISOString(),
        ended_on: new Date().toISOString().slice(0, 10),
      })
      .eq("id", season.id);
    check("owner can close the season", !closeErr, closeErr?.message);

    // --- the lock -----------------------------------------------------------
    console.log("\nThe closed season is read-only");

    const { error: lockedMatchErr } = await owner
      .from("matches")
      .update({ status: "played", home_score: 2, away_score: 1 })
      .eq("id", match.id);
    check(
      "a result cannot be entered in a closed season",
      Boolean(lockedMatchErr),
      "update was accepted",
    );

    const { error: lockedInsertErr } = await owner.from("matches").insert({
      competition_id: competition.id,
      stage_id: stage.id,
      home_team_id: teams[1].id,
      away_team_id: teams[0].id,
      status: "scheduled",
    });
    check(
      "a fixture cannot be added to a closed season",
      Boolean(lockedInsertErr),
      "insert was accepted",
    );

    const { error: lockedGwErr } = await owner.from("gameweeks").insert({
      season_id: season.id,
      number: 1,
      start_date: "2030-01-01",
      deadline: "2030-01-01T12:00:00Z",
    });
    check(
      "a Gameweek cannot be added to a closed season",
      Boolean(lockedGwErr),
      "insert was accepted",
    );

    const { error: lockedCompErr } = await owner
      .from("competitions")
      .update({ name: "Renamed after close" })
      .eq("id", competition.id);
    check(
      "a competition cannot be edited after close",
      Boolean(lockedCompErr),
      "update was accepted",
    );

    // The archive tables are deliberately outside the lock — closing again
    // after a reopen has to be able to rebuild them.
    const { error: archiveErr } = await owner
      .from("season_awards")
      .update({ subject_name: teams[0].name })
      .eq("season_id", season.id);
    check(
      "the archive itself stays writable, so a re-close can rebuild it",
      !archiveErr,
      archiveErr?.message,
    );

    // --- the archive is actually readable -----------------------------------
    // An empty honours page passes any smoke test, so prove it with real rows.
    console.log("\nThe honours page shows what was archived");

    const base = BASE;
    await assertOurApp(base);
    try {
      const response = await fetch(`${base}/honours`, { cache: "no-store" });
      const body = await response.text();
      check(
        "the closed season appears on /honours",
        response.status === 200 && body.includes(`Close Check ${number}`),
        `status ${response.status}`,
      );
      check(
        "its champion is named",
        body.includes(teams[0].name),
        "the club is missing from the board",
      );
    } catch (error) {
      check("the honours page responds", false, String(error));
    }

    // --- who may reopen -----------------------------------------------------
    console.log("\nReopening is the owner's alone");

    const email = `closecheck-${stamp.toString(36)}@vfa.test`;
    const { data: created, error: userErr } = await service.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
    });
    if (userErr) throw userErr;
    cleanup.userId = created.user.id;
    await service
      .from("profiles")
      .upsert({ id: created.user.id, role: "admin", display_name: "close check" });
    await service.from("admin_capabilities").insert([
      { profile_id: created.user.id, capability: "season.manage" },
      { profile_id: created.user.id, capability: "competitions.manage" },
    ]);

    const other = anon();
    const { error: otherSignIn } = await other.auth.signInWithPassword({
      email,
      password: PASSWORD,
    });
    if (otherSignIn) throw new Error(`could not sign in helper admin: ${otherSignIn.message}`);

    const { error: otherReopenErr } = await other
      .from("seasons")
      .update({ status: "upcoming" })
      .eq("id", season.id);
    const { data: stillClosed } = await service
      .from("seasons")
      .select("status")
      .eq("id", season.id)
      .single();
    check(
      "an admin with season.manage cannot reopen a closed season",
      Boolean(otherReopenErr) || stillClosed.status === "completed",
      "the season was reopened",
    );

    const { error: reopenErr } = await owner
      .from("seasons")
      .update({ status: "upcoming", closed_at: null, ended_on: null })
      .eq("id", season.id);
    check("owner can reopen a closed season", !reopenErr, reopenErr?.message);

    const { error: afterReopenErr } = await owner
      .from("matches")
      .update({ status: "played", home_score: 2, away_score: 1 })
      .eq("id", match.id);
    check(
      "results can be entered again once reopened",
      !afterReopenErr,
      afterReopenErr?.message,
    );

    // --- and the second close still works -----------------------------------
    const { error: recloseErr } = await owner
      .from("seasons")
      .update({ status: "completed" })
      .eq("id", season.id);
    check("the season can be closed a second time", !recloseErr, recloseErr?.message);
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
