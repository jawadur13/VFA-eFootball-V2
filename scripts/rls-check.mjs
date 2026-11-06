/**
 * Authorization verification against the real project.
 *
 * Proves the permission boundary the way the app actually hits it: through
 * PostgREST with real JWTs, as anon / a manager / a limited admin / the owner.
 * This is the check that cannot be replaced by reading code — an RLS policy that
 * is subtly too generous looks perfectly fine in a diff.
 *
 *   node scripts/rls-check.mjs
 *
 * Creates its own throwaway users and rows and removes them at the end.
 * See docs/audit/14-build-execution-plan.md §0.1 and 11-spec-admin-permissions.md.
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
} = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
);

const admin = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const anon = () =>
  createClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

const PASSWORD = "RlsCheck!2026x";
const created = {
  competitions: [],
  users: [],
  teams: [],
  stages: [],
  matches: [],
  news: [],
  managers: [],
  media: [],
};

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

/** Sign a user in and return a client carrying their JWT. */
async function clientFor(email) {
  const c = anon();
  const { error } = await c.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw new Error(`could not sign in ${email}: ${error.message}`);
  return c;
}

async function makeUser(email, role) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error) throw error;
  created.users.push(data.user.id);
  const { error: pErr } = await admin
    .from("profiles")
    .upsert({ id: data.user.id, role, display_name: email.split("@")[0] });
  if (pErr) throw pErr;
  return data.user.id;
}

async function main() {
  // Before anything exists to leave behind: this used to be asked two hundred
  // lines later, after four clubs and three logins had been created.
  await assertOurApp(BASE);

  const stamp = Date.now().toString(36);

  // --- actors --------------------------------------------------------------
  const mgrAId = await makeUser(`rlscheck-mgr-a-${stamp}@vfa.test`, "manager");
  const mgrBId = await makeUser(`rlscheck-mgr-b-${stamp}@vfa.test`, "manager");
  const scorerId = await makeUser(`rlscheck-scorer-${stamp}@vfa.test`, "admin");

  await admin
    .from("admin_capabilities")
    .insert({ profile_id: scorerId, capability: "results.enter" });

  const { data: managerRows, error: mErr } = await admin
    .from("managers")
    .insert([
      { profile_id: mgrAId, name: "RLS Manager A" },
      { profile_id: mgrBId, name: "RLS Manager B" },
    ])
    .select("id, profile_id");
  if (mErr) throw mErr;
  created.managers.push(...managerRows.map((m) => m.id));
  const managerA = managerRows.find((m) => m.profile_id === mgrAId).id;
  const managerB = managerRows.find((m) => m.profile_id === mgrBId).id;

  const { data: teamRows, error: tErr } = await admin
    .from("teams")
    .insert([
      {
        name: `RLS Team A ${stamp}`,
        short_name: "RLA",
        slug: `rls-a-${stamp}`,
        manager_id: managerA,
      },
      {
        name: `RLS Team B ${stamp}`,
        short_name: "RLB",
        slug: `rls-b-${stamp}`,
        manager_id: managerB,
      },
    ])
    .select("id, slug");
  if (tErr) throw tErr;
  created.teams.push(...teamRows.map((t) => t.id));
  const [teamA, teamB] = teamRows;

  const { data: draft } = await admin
    .from("news")
    .insert({
      title: `RLS draft ${stamp}`,
      slug: `rls-draft-${stamp}`,
      body: "hidden",
      status: "draft",
    })
    .select("id")
    .single();
  created.news.push(draft.id);

  const { data: season } = await admin
    .from("seasons")
    .select("id")
    .eq("status", "active")
    .single();
  /*
    A league to hang the fixtures on, made here if the season has none.

    Borrowed from Season 09's seed until that season was emptied, at which
    point this threw before a single check ran. Tracked like everything else it
    creates, so the cleanup takes it away again.
  */
  let { data: comp } = await admin
    .from("competitions")
    .select("id")
    .eq("season_id", season.id)
    .eq("code", "VPL")
    .maybeSingle();

  if (!comp) {
    const { data: made, error } = await admin
      .from("competitions")
      .insert({
        season_id: season.id,
        code: "VPL",
        name: `RLS Check ${stamp}`,
        slug: `rls-check-${stamp}`,
        format: "round_robin",
      })
      .select("id")
      .single();
    if (error) throw error;
    comp = made;
    created.competitions.push(comp.id);
  }
  const { data: stage } = await admin
    .from("stages")
    .insert({
      competition_id: comp.id,
      name: `RLS Stage ${stamp}`,
      type: "league",
      order: 99,
    })
    .select("id")
    .single();
  created.stages.push(stage.id);
  const { data: match } = await admin
    .from("matches")
    .insert({
      competition_id: comp.id,
      stage_id: stage.id,
      home_team_id: teamA.id,
      away_team_id: teamB.id,
    })
    .select("id")
    .single();
  created.matches.push(match.id);

  // --- anonymous -----------------------------------------------------------
  console.log("\nAnonymous visitor");
  const guest = anon();

  const { data: publicTeams } = await guest.from("teams").select("id").limit(1);
  check("can read teams", (publicTeams ?? []).length > 0);

  const { data: publicStandings, error: stErr } = await guest
    .from("standings")
    .select("id")
    .limit(1);
  check("can read standings", !stErr, stErr?.message);
  void publicStandings;

  const { error: guestInsert } = await guest
    .from("teams")
    .insert({ name: `hacked ${stamp}`, short_name: "HAX", slug: `hacked-${stamp}` });
  check("cannot create a team", Boolean(guestInsert), "insert succeeded");

  const { data: guestNews } = await guest.from("news").select("id").eq("id", draft.id);
  check("cannot see unpublished news", (guestNews ?? []).length === 0);

  const { error: guestRules } = await guest.from("rule_nodes").select("id").limit(1);
  const { data: guestRuleRows } = await guest.from("rule_nodes").select("id").limit(1);
  check(
    "cannot read the rulebook draft tree",
    (guestRuleRows ?? []).length === 0,
    guestRules?.message,
  );

  // --- manager -------------------------------------------------------------
  console.log("\nManager (own team only)");
  const mgr = await clientFor(`rlscheck-mgr-a-${stamp}@vfa.test`);

  const { data: ownEdit, error: ownErr } = await mgr
    .from("teams")
    .update({ bio: "we are back" })
    .eq("id", teamA.id)
    .select("id");
  check(
    "can edit their own team's bio",
    !ownErr && (ownEdit ?? []).length === 1,
    ownErr?.message,
  );

  const { data: foreignEdit } = await mgr
    .from("teams")
    .update({ bio: "vandalism" })
    .eq("id", teamB.id)
    .select("id");
  check("cannot edit another team", (foreignEdit ?? []).length === 0);

  const { error: renameErr } = await mgr
    .from("teams")
    .update({ name: `Renamed ${stamp}` })
    .eq("id", teamA.id);
  check(
    "cannot rename their own team (column guard)",
    Boolean(renameErr),
    "rename succeeded",
  );

  const { error: mgrPlayer } = await mgr
    .from("players")
    .insert({ team_id: teamA.id, name: "Ghost Signing", position: "FW" });
  check("cannot add a player", Boolean(mgrPlayer), "insert succeeded");

  // An UPDATE blocked by RLS reports no error — it simply matches no rows. The
  // only trustworthy assertion is to read the row back.
  await mgr
    .from("matches")
    .update({ status: "played", home_score: 9, away_score: 0 })
    .eq("id", match.id);
  const { data: afterMgr } = await admin
    .from("matches")
    .select("home_score, status")
    .eq("id", match.id)
    .single();
  check(
    "cannot enter a result",
    afterMgr.home_score === null && afterMgr.status === "scheduled",
    `match is now ${afterMgr.status} ${afterMgr.home_score}`,
  );

  // SEC-1 (0032): a profile must not be able to raise its own privileges.
  {
    const { error } = await mgr
      .from("profiles")
      .update({ is_super_admin: true, role: "admin" })
      .eq("id", mgrAId);
    const { data: after } = await admin
      .from("profiles")
      .select("role, is_super_admin")
      .eq("id", mgrAId)
      .single();
    check(
      "manager cannot make themselves super admin",
      Boolean(error) && after.role === "manager" && after.is_super_admin === false,
      error ? `profile is now ${after.role} / ${after.is_super_admin}` : "update was accepted",
    );
  }

  // SEC-7 (0032): a manager cannot rename themselves or change status.
  {
    const { error } = await mgr
      .from("managers")
      .update({ name: "Impostor" })
      .eq("profile_id", mgrAId);
    const { data: after } = await admin
      .from("managers")
      .select("name")
      .eq("profile_id", mgrAId)
      .single();
    check(
      "manager cannot rename themselves",
      Boolean(error) && after.name === "RLS Manager A",
      error ? `name is now ${after.name}` : "rename was accepted",
    );
  }

  // SEC-3 (0032): managers.manage must not reach is_super_admin either.
  {
    const email = `rlscheck-mm-${stamp}@vfa.test`;
    const id = await makeUser(email, "admin");
    await admin
      .from("admin_capabilities")
      .insert({ profile_id: id, capability: "managers.manage" });
    const c = await clientFor(email);
    const { error } = await c.from("profiles").update({ is_super_admin: true }).eq("id", id);
    const { data: after } = await admin
      .from("profiles")
      .select("is_super_admin")
      .eq("id", id)
      .single();
    check(
      "managers.manage cannot grant super admin",
      Boolean(error) && after.is_super_admin === false,
      error ? "" : "update was accepted",
    );
  }

  // SEC-4c (0044): the shared rate-limit table is nobody's to read or write,
  // and only the service role may count against it.
  {
    const { data: rlRows, error: rlReadErr } = await anon()
      .from("rate_limits")
      .select("key")
      .limit(1);
    check(
      "anon cannot read rate_limits",
      Boolean(rlReadErr) || (rlRows ?? []).length === 0,
      "rows were returned",
    );
    const { error: rlWriteErr } = await anon().from("rate_limits").insert({
      key: "rls-check",
      window_start: new Date().toISOString(),
      count: 0,
      expires_at: new Date().toISOString(),
    });
    check("anon cannot write rate_limits", Boolean(rlWriteErr), "insert was accepted");
    const { error: rlRpcErr } = await anon().rpc("hit_rate_limit", {
      p_key: "rls-check",
      p_limit: 1,
      p_window_seconds: 60,
    });
    check("anon cannot call hit_rate_limit", Boolean(rlRpcErr), "call succeeded");
  }

  // SEC-5 (0033): internal engine functions are not callable over REST.
  {
    const { error } = await anon().rpc("recompute_stage_standings", {
      p_stage_id: stage.id,
    });
    check("anon cannot call recompute_stage_standings", Boolean(error), "call succeeded");
    const { error: mgrRpcErr } = await mgr.rpc("recompute_stage_standings", {
      p_stage_id: stage.id,
    });
    check(
      "a manager cannot call recompute_stage_standings",
      Boolean(mgrRpcErr),
      "call succeeded",
    );
  }

  // SEC-6 (0033): the migration ledger is not client-writable. The probe only
  // ever targets a throwaway row it inserted itself, so a database that still
  // has the hole loses nothing real to this check.
  {
    const probe = `zz-rls-probe-${stamp}.sql`;
    await admin.from("schema_migrations").insert({ name: probe, checksum: "probe" });
    const { error, count } = await mgr
      .from("schema_migrations")
      .delete({ count: "exact" })
      .eq("name", probe);
    const { data: still } = await admin
      .from("schema_migrations")
      .select("name")
      .eq("name", probe);
    await admin.from("schema_migrations").delete().eq("name", probe);
    check(
      "a manager cannot delete from schema_migrations",
      (Boolean(error) || count === 0) && (still ?? []).length === 1,
      error ? "" : `deleted ${count} rows`,
    );
  }

  // --- limited admin: results.enter only -----------------------------------
  console.log("\nAdmin with results.enter only");
  const scorer = await clientFor(`rlscheck-scorer-${stamp}@vfa.test`);

  const { data: scored, error: scoreErr } = await scorer
    .from("matches")
    .update({ status: "played", home_score: 2, away_score: 1 })
    .eq("id", match.id)
    .select("id");
  check(
    "can enter a result",
    !scoreErr && (scored ?? []).length === 1,
    scoreErr?.message,
  );

  const { error: fixtureErr } = await scorer
    .from("matches")
    .update({ home_team_id: teamB.id })
    .eq("id", match.id);
  check(
    "cannot change the fixture (column split)",
    Boolean(fixtureErr),
    "update succeeded",
  );

  const { error: gwErr } = await scorer.from("gameweeks").insert({
    season_id: season.id,
    number: 99,
    start_date: "2026-01-01",
    deadline: "2026-01-07T20:00:00Z",
  });
  check("cannot create a Gameweek", Boolean(gwErr), "insert succeeded");

  const { error: teamErr } = await scorer
    .from("teams")
    .insert({ name: `Scorer Team ${stamp}`, short_name: "SCT", slug: `scorer-${stamp}` });
  check("cannot create a team", Boolean(teamErr), "insert succeeded");

  const { error: newsErr } = await scorer
    .from("news")
    .insert({ title: `Scorer news ${stamp}`, slug: `scorer-news-${stamp}`, body: "x" });
  check("cannot publish news", Boolean(newsErr), "insert succeeded");

  const { error: capErr } = await scorer
    .from("admin_capabilities")
    .insert({ profile_id: scorerId, capability: "teams.manage" });
  check("cannot grant itself more capabilities", Boolean(capErr), "insert succeeded");

  // --- Storage --------------------------------------------------------------
  // Uploads go straight from the browser to Storage, so the bucket policy is
  // the only thing standing between a manager and another club's crest.
  console.log("\nStorage uploads");

  const png = new Blob([Buffer.from("89504e470d0a1a0a0000000d49484452", "hex")], {
    type: "image/png",
  });
  const upload = (client, path) =>
    client.storage.from("media").upload(path, png, { upsert: true });

  const ownCrest = await upload(mgr, `teams/${teamA.id}/rlscheck-${stamp}.png`);
  check(
    "a manager can upload their own club's crest",
    !ownCrest.error,
    ownCrest.error?.message,
  );
  if (!ownCrest.error) created.media.push(`teams/${teamA.id}/rlscheck-${stamp}.png`);

  const foreignCrest = await upload(mgr, `teams/${teamB.id}/rlscheck-${stamp}.png`);
  check(
    "a manager cannot upload to another club",
    Boolean(foreignCrest.error),
    "upload succeeded",
  );

  const managerPlayerPhoto = await upload(
    mgr,
    `players/${teamA.id}/rlscheck-${stamp}.png`,
  );
  check(
    "a manager cannot upload player photos",
    Boolean(managerPlayerPhoto.error),
    "upload succeeded",
  );

  const scorerCrest = await upload(
    scorer,
    `teams/${teamA.id}/rlscheck-scorer-${stamp}.png`,
  );
  check(
    "a results-only admin cannot upload a crest",
    Boolean(scorerCrest.error),
    "upload succeeded",
  );

  /*
    Their own photograph (migration 0022).

    `managers/<id>/` was writable only with `managers.manage`, which is why
    fifteen managers had no photograph between them — the field, the form and
    the public page all existed and the only person who could fill it in was
    somebody else. Same rule as the club folder, one along, and fenced the same
    way: their own id and nobody else's.
  */
  const ownPhoto = await upload(mgr, `managers/${managerA}/rlscheck-${stamp}.png`);
  check("a manager can upload their own photo", !ownPhoto.error, ownPhoto.error?.message);
  if (!ownPhoto.error) created.media.push(`managers/${managerA}/rlscheck-${stamp}.png`);

  const foreignPhoto = await upload(mgr, `managers/${managerB}/rlscheck-${stamp}.png`);
  check(
    "a manager cannot upload another manager's photo",
    Boolean(foreignPhoto.error),
    "upload succeeded",
  );

  // --- what a limited admin actually SEES ----------------------------------
  console.log("\nAdmin pages, as a results-only admin");

  const base = BASE;
  const scorerSession = await (async () => {
    const c = anon();
    const { data } = await c.auth.signInWithPassword({
      email: `rlscheck-scorer-${stamp}@vfa.test`,
      password: PASSWORD,
    });
    return data.session;
  })();

  if (scorerSession) {
    const ref = new URL(NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
    const encoded =
      "base64-" +
      Buffer.from(JSON.stringify(scorerSession), "utf8")
        .toString("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
    const chunks = [];
    let rest = encoded;
    while (rest.length > 0) {
      let size = rest.length;
      while (encodeURIComponent(rest.slice(0, size)).length > 3180) size -= 32;
      chunks.push(rest.slice(0, size));
      rest = rest.slice(size);
    }
    const cookie =
      chunks.length === 1
        ? `sb-${ref}-auth-token=${encodeURIComponent(chunks[0])}`
        : chunks
            .map(
              (chunk, index) =>
                `sb-${ref}-auth-token.${index}=${encodeURIComponent(chunk)}`,
            )
            .join("; ");

    const page = async (path) => {
      const response = await fetch(`${base}${path}`, { headers: { cookie } });
      return { status: response.status, body: await response.text() };
    };

    const matches = await page("/admin/matches");
    check(
      "can open the matches list",
      matches.status === 200 && !matches.body.includes("do not have access"),
      `status ${matches.status}`,
    );

    const teams = await page("/admin/teams");
    check(
      "is refused the clubs page, politely",
      teams.status === 200 &&
        teams.body.includes("do not have access") &&
        !teams.body.includes("Something went wrong"),
      teams.body.includes("Something went wrong")
        ? "error boundary"
        : `status ${teams.status}`,
    );

    const admins = await page("/admin/admins");
    check(
      "is refused the admins page",
      admins.status === 200 && admins.body.includes("do not have access"),
      `status ${admins.status}`,
    );

    check(
      "sidebar hides sections they cannot open",
      !matches.body.includes(">Clubs<") &&
        !matches.body.includes("/admin/admins") &&
        matches.body.includes("/admin/matches"),
      "nav still offers a forbidden section",
    );
  } else {
    console.log("  SKIP page checks — could not sign the limited admin in");
  }

  // --- owner ---------------------------------------------------------------
  console.log("\nOwner");
  const ownerEmail = process.env.ADMIN_EMAIL;
  if (ownerEmail && process.env.ADMIN_PASSWORD) {
    const owner = anon();
    const { error: signInErr } = await owner.auth.signInWithPassword({
      email: ownerEmail,
      password: process.env.ADMIN_PASSWORD,
    });
    if (signInErr) {
      check("owner can sign in", false, signInErr.message);
    } else {
      const { data: ownerTeam, error: ownerTeamErr } = await owner
        .from("teams")
        .insert({
          name: `Owner Team ${stamp}`,
          short_name: "OWN",
          slug: `owner-${stamp}`,
        })
        .select("id")
        .single();
      check("owner can create a team", !ownerTeamErr, ownerTeamErr?.message);
      if (ownerTeam) created.teams.push(ownerTeam.id);

      const { data: ownerNews } = await owner
        .from("news")
        .select("id")
        .eq("id", draft.id);
      check("owner can see unpublished news", (ownerNews ?? []).length === 1);
    }
  } else {
    console.log("  SKIP  owner checks (ADMIN_EMAIL / ADMIN_PASSWORD not set)");
  }
}

async function cleanup() {
  for (const id of created.matches) await admin.from("matches").delete().eq("id", id);
  for (const id of created.stages) await admin.from("stages").delete().eq("id", id);
  for (const id of created.news) await admin.from("news").delete().eq("id", id);
  if (created.media.length > 0) await admin.storage.from("media").remove(created.media);
  for (const id of created.competitions)
    await admin.from("competitions").delete().eq("id", id);
  for (const id of created.teams) await admin.from("teams").delete().eq("id", id);
  for (const id of created.managers) await admin.from("managers").delete().eq("id", id);
  for (const id of created.users) await admin.auth.admin.deleteUser(id);
}

cleanupOnSignal(cleanup);

main()
  .catch((error) => {
    failures.push(`threw: ${error.message}`);
    console.error("\nERROR:", error.message);
  })
  .finally(async () => {
    await cleanup().catch((e) => console.error("cleanup:", e.message));
    console.log(`\n${passed} passed, ${failures.length} failed`);
    if (failures.length > 0) {
      console.log(failures.map((f) => `  - ${f}`).join("\n"));
      process.exitCode = 1;
    }
  });
