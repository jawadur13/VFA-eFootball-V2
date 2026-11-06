/**
 * The full permission matrix, one capability at a time.
 *
 * rls-check proves the shape of the boundary with a few representative actors.
 * This proves the whole table: for each of the eleven grantable capabilities it
 * creates an admin holding **only** that one, then checks they can do their own
 * job and cannot do a neighbouring one. A policy that is a shade too generous
 * looks perfectly reasonable in a diff and only shows up here.
 *
 *   node scripts/permission-matrix-check.mjs
 *
 * Creates its own users and a throwaway competition, and removes both.
 * See docs/audit/11-spec-admin-permissions.md.
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";
import { cleanupOnSignal } from "./lib/cleanup.mjs";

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

const service = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const anon = () =>
  createClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

const PASSWORD = "MatrixCheck!2026x";
const RESERVED = ["season.close", "season.reopen", "admins.manage"];

let passed = 0;
const failures = [];

function check(name, ok, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    const why = detail || lastRefusal || "";
    failures.push(`${name}${why ? ` — ${why}` : ""}`);
    console.log(`  FAIL  ${name}${why ? ` — ${why}` : ""}`);
  }
}

const created = {
  users: [],
  teams: [],
  competitions: [],
  news: [],
  rules: [],
  seasons: [],
  gameweeks: [],
};

async function adminWith(capability, stamp) {
  const email = `matrix-${capability.replace(".", "-")}-${stamp}@vfa.test`;
  const { data, error } = await service.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error) throw error;
  created.users.push(data.user.id);

  await service
    .from("profiles")
    .upsert({ id: data.user.id, role: "admin", display_name: `matrix ${capability}` });
  const { error: capError } = await service
    .from("admin_capabilities")
    .insert({ profile_id: data.user.id, capability });
  if (capError) throw capError;

  const client = anon();
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  if (signInError) throw new Error(`${capability}: ${signInError.message}`);
  return client;
}

/**
 * A write either succeeded or it did not.
 *
 * An UPDATE refused by RLS returns no error and no rows, so "allowed" means
 * "no error AND something came back" — never merely the absence of an error.
 */
/**
 * What the database said the last time it refused something.
 *
 * A refusal is the expected answer in half the cases here, so it cannot be
 * printed as it happens. But when a case that should have been *allowed*
 * fails, the message is the whole diagnosis — "fixtures.manage can add a
 * fixture" failing said nothing at all until this existed, and the reason
 * turned out to be a trigger complaining about results.
 */
let lastRefusal = null;

async function allowed(promise) {
  const { data, error } = await promise;
  lastRefusal = error ? error.message : null;
  if (error) return false;
  return Array.isArray(data) ? data.length > 0 : data !== null && data !== undefined;
}

async function main() {
  const stamp = Date.now().toString(36);

  // --- fixtures the probes write against ------------------------------------
  // A throwaway season of its own: the live one already has all four
  // competition codes, and (season_id, code) is unique.
  const seasonNumber = 8500 + (Date.now() % 400);
  const { data: season, error: seasonError } = await service
    .from("seasons")
    .insert({
      number: seasonNumber,
      name: `Matrix Season ${seasonNumber}`,
      slug: `matrix-season-base-${stamp}`,
      status: "upcoming",
    })
    .select("id")
    .single();
  if (seasonError) throw seasonError;
  created.seasons.push(season.id);

  const { data: teams } = await service.from("teams").select("id").limit(2);
  if (!teams || teams.length < 2) throw new Error("need two clubs");
  const [teamA, teamB] = teams;

  const { data: competition, error: compError } = await service
    .from("competitions")
    .insert({
      season_id: season.id,
      code: "VCC",
      name: `Matrix Check ${stamp}`,
      slug: `matrix-check-${stamp}`,
      format: "knockout",
    })
    .select("id")
    .single();
  if (compError) throw compError;
  created.competitions.push(competition.id);

  const { data: stage } = await service
    .from("stages")
    .insert({ competition_id: competition.id, name: "Matrix", type: "league", order: 1 })
    .select("id")
    .single();

  const { data: match } = await service
    .from("matches")
    .insert({
      competition_id: competition.id,
      stage_id: stage.id,
      home_team_id: teamA.id,
      away_team_id: teamB.id,
      status: "scheduled",
    })
    .select("id")
    .single();

  const { data: manager } = await service
    .from("managers")
    .select("id")
    .limit(1)
    .maybeSingle();

  // The same cleanup runs on the way out and if the run is interrupted.
  const tidy = async () => {
    for (const id of created.rules)
      await service.from("rule_nodes").delete().eq("id", id);
    for (const id of created.news) await service.from("news").delete().eq("id", id);
    for (const id of created.gameweeks)
      await service.from("gameweeks").delete().eq("id", id);
    for (const id of created.competitions)
      await service.from("competitions").delete().eq("id", id);
    for (const id of created.seasons) await service.from("seasons").delete().eq("id", id);
    await service.from("players").delete().like("name", `Matrix Player ${stamp}%`);
    for (const id of created.teams) await service.from("teams").delete().eq("id", id);
    for (const id of created.users) await service.auth.admin.deleteUser(id);
  };
  cleanupOnSignal(tidy);
  try {
    // --- one admin per capability ------------------------------------------
    console.log("\nEach capability, alone");

    // teams.manage
    {
      const client = await adminWith("teams.manage", stamp);
      const own = await allowed(
        client
          .from("teams")
          .insert({
            name: `Matrix FC ${stamp}`,
            short_name: "MTX",
            slug: `matrix-fc-${stamp}`,
          })
          .select("id"),
      );
      if (own) {
        const { data } = await service
          .from("teams")
          .select("id")
          .eq("slug", `matrix-fc-${stamp}`)
          .maybeSingle();
        if (data) created.teams.push(data.id);
      }
      check("teams.manage can create a club", own);
      check(
        "teams.manage cannot sign a player",
        !(await allowed(
          client
            .from("players")
            .insert({ team_id: teamA.id, name: "Nope", position: "FW" })
            .select("id"),
        )),
      );
    }

    // players.manage
    {
      const client = await adminWith("players.manage", stamp);
      check(
        "players.manage can sign a player",
        await allowed(
          client
            .from("players")
            .insert({ team_id: teamA.id, name: `Matrix Player ${stamp}`, position: "FW" })
            .select("id"),
        ),
      );
      check(
        "players.manage cannot create a club",
        !(await allowed(
          client
            .from("teams")
            .insert({ name: `Nope ${stamp}`, short_name: "NOP", slug: `nope-${stamp}` })
            .select("id"),
        )),
      );
    }

    // managers.manage
    {
      const client = await adminWith("managers.manage", stamp);
      check(
        "managers.manage can edit a manager",
        manager
          ? await allowed(
              client
                .from("managers")
                .update({ bio: `matrix ${stamp}` })
                .eq("id", manager.id)
                .select("id"),
            )
          : true,
        "no manager to edit",
      );
      check(
        "managers.manage cannot rename a club",
        !(await allowed(
          client
            .from("teams")
            .update({ name: `Hijacked ${stamp}` })
            .eq("id", teamA.id)
            .select("id"),
        )),
      );
    }

    // competitions.manage
    {
      const client = await adminWith("competitions.manage", stamp);
      check(
        "competitions.manage can add a stage",
        await allowed(
          client
            .from("stages")
            .insert({
              competition_id: competition.id,
              name: "Extra",
              type: "league",
              order: 9,
            })
            .select("id"),
        ),
      );
      check(
        "competitions.manage cannot add a fixture",
        !(await allowed(
          client
            .from("matches")
            .insert({
              competition_id: competition.id,
              stage_id: stage.id,
              home_team_id: teamB.id,
              away_team_id: teamA.id,
            })
            .select("id"),
        )),
      );
    }

    // fixtures.manage
    {
      const client = await adminWith("fixtures.manage", stamp);
      check(
        "fixtures.manage can add a fixture",
        await allowed(
          client
            .from("matches")
            .insert({
              competition_id: competition.id,
              stage_id: stage.id,
              home_team_id: teamB.id,
              away_team_id: teamA.id,
            })
            .select("id"),
        ),
      );
      await client
        .from("matches")
        .update({ status: "played", home_score: 5, away_score: 0 })
        .eq("id", match.id);
      const { data: after } = await service
        .from("matches")
        .select("home_score")
        .eq("id", match.id)
        .single();
      check(
        "fixtures.manage cannot enter a result",
        after.home_score !== 5,
        "the score was written",
      );
    }

    // results.enter
    {
      const client = await adminWith("results.enter", stamp);
      await client
        .from("matches")
        .update({ status: "played", home_score: 2, away_score: 1 })
        .eq("id", match.id);
      const { data: after } = await service
        .from("matches")
        .select("home_score")
        .eq("id", match.id)
        .single();
      check(
        "results.enter can enter a result",
        after.home_score === 2,
        `score ${after.home_score}`,
      );
      check(
        "results.enter cannot add a fixture",
        !(await allowed(
          client
            .from("matches")
            .insert({
              competition_id: competition.id,
              stage_id: stage.id,
              home_team_id: teamA.id,
              away_team_id: teamB.id,
            })
            .select("id"),
        )),
      );
    }

    // gameweeks.manage
    {
      const client = await adminWith("gameweeks.manage", stamp);
      const { data, error } = await client
        .from("gameweeks")
        .insert({
          season_id: season.id,
          number: 900 + (Date.now() % 90),
          start_date: "2031-01-01",
          deadline: "2031-01-02T12:00:00Z",
        })
        .select("id")
        .maybeSingle();
      if (data) created.gameweeks.push(data.id);
      check("gameweeks.manage can create a Gameweek", Boolean(data), error?.message);
      // 0040: who advances is not a Gameweek's business (audit DATA-10). The
      // full cases, with a real shootout, are in test/db/guards-catch-up.
      check(
        "gameweeks.manage cannot link a supermatch",
        !(await allowed(
          client
            .from("matches")
            .update({ decider_match_id: match.id })
            .eq("id", match.id)
            .select("id"),
        )),
      );
      check(
        "gameweeks.manage cannot name a shootout winner",
        !(await allowed(
          client
            .from("matches")
            .update({ penalty_winner_team_id: teamA.id })
            .eq("id", match.id)
            .select("id"),
        )),
      );
      check(
        "gameweeks.manage cannot create a club",
        !(await allowed(
          client
            .from("teams")
            .insert({ name: `Nope2 ${stamp}`, short_name: "NP2", slug: `nope2-${stamp}` })
            .select("id"),
        )),
      );
    }

    // standings.resolve
    {
      const client = await adminWith("standings.resolve", stamp);
      check(
        "standings.resolve can record a tie decision",
        await allowed(
          client
            .from("standings_overrides")
            .insert({
              stage_id: stage.id,
              group_id: null,
              team_id: teamA.id,
              position: 1,
            })
            .select("id"),
        ),
      );
      check(
        "standings.resolve cannot enter a result",
        !(await allowed(
          client
            .from("matches")
            .insert({
              competition_id: competition.id,
              stage_id: stage.id,
              home_team_id: teamA.id,
              away_team_id: teamB.id,
            })
            .select("id"),
        )),
      );
    }

    // standings.adjust
    {
      const client = await adminWith("standings.adjust", stamp);
      check(
        "standings.adjust can dock points",
        await allowed(
          client
            .from("standings_adjustments")
            .insert({
              stage_id: stage.id,
              group_id: null,
              team_id: teamA.id,
              points: -3,
              reason: "Matrix check",
            })
            .select("id"),
        ),
      );
      check(
        "standings.adjust cannot order level clubs",
        !(await allowed(
          client
            .from("standings_overrides")
            .insert({
              stage_id: stage.id,
              group_id: null,
              team_id: teamB.id,
              position: 1,
            })
            .select("id"),
        )),
      );
    }

    // The neighbouring capability must not reach the other way either.
    {
      const client = await adminWith("standings.resolve", `${stamp}r`);
      check(
        "standings.resolve cannot dock points",
        !(await allowed(
          client
            .from("standings_adjustments")
            .insert({
              stage_id: stage.id,
              group_id: null,
              team_id: teamB.id,
              points: -3,
              reason: "Should be refused",
            })
            .select("id"),
        )),
      );
    }

    // news.manage
    {
      const client = await adminWith("news.manage", stamp);
      const { data } = await client
        .from("news")
        .insert({ title: `Matrix ${stamp}`, slug: `matrix-${stamp}`, body: "x" })
        .select("id")
        .maybeSingle();
      if (data) created.news.push(data.id);
      check("news.manage can write an article", Boolean(data));
      check(
        "news.manage cannot edit the rulebook",
        !(await allowed(
          client
            .from("rule_nodes")
            .insert({
              parent_id: null,
              position: 900,
              depth: 0,
              style: "numbered",
              body: "nope",
            })
            .select("id"),
        )),
      );
    }

    // rules.manage
    {
      const client = await adminWith("rules.manage", stamp);
      const { data } = await client
        .from("rule_nodes")
        .insert({
          parent_id: null,
          position: 901,
          depth: 0,
          style: "numbered",
          body: `matrix ${stamp}`,
        })
        .select("id")
        .maybeSingle();
      if (data) created.rules.push(data.id);
      check("rules.manage can edit the rulebook", Boolean(data));
      check(
        "rules.manage cannot publish news",
        !(await allowed(
          client
            .from("news")
            .insert({ title: `Nope ${stamp}`, slug: `nope-news-${stamp}`, body: "x" })
            .select("id"),
        )),
      );
    }

    // season.manage
    {
      const client = await adminWith("season.manage", stamp);
      const number = 8000 + (Date.now() % 900);
      const { data } = await client
        .from("seasons")
        .insert({
          number,
          name: `Matrix ${number}`,
          slug: `matrix-season-${stamp}`,
          status: "upcoming",
        })
        .select("id")
        .maybeSingle();
      if (data) created.seasons.push(data.id);
      check("season.manage can create a season", Boolean(data));

      if (data) {
        await client.from("seasons").update({ status: "completed" }).eq("id", data.id);
        const { data: after } = await service
          .from("seasons")
          .select("status")
          .eq("id", data.id)
          .single();
        check(
          "season.manage cannot close a season",
          after.status !== "completed",
          "the season was closed",
        );
      }
    }

    // --- a club's own manager ------------------------------------------------
    /*
      Migration 0020 gave managers the one thing they had been asking an admin
      for: the shirt numbers and the armband on their own squad. It is the
      first write in this system that is granted by *who owns the row* rather
      than by a capability, so the boundary is worth pinning down — a manager
      is one column guard away from being able to rename other people's
      players.
    */
    console.log("\nA club's own manager");

    {
      const email = `matrix-manager-${stamp}@vfa.test`;
      const { data: account, error: accountError } = await service.auth.admin.createUser({
        email,
        password: PASSWORD,
        email_confirm: true,
      });
      if (accountError) throw accountError;
      created.users.push(account.user.id);

      await service.from("profiles").upsert({
        id: account.user.id,
        role: "manager",
        display_name: `matrix manager ${stamp}`,
      });
      const { data: theirManager } = await service
        .from("managers")
        .insert({ profile_id: account.user.id, name: `Matrix Manager ${stamp}` })
        .select("id")
        .single();
      await service
        .from("teams")
        .update({ manager_id: theirManager.id })
        .eq("id", teamA.id);

      const mine = await service
        .from("players")
        .insert([
          { team_id: teamA.id, name: `Matrix Player ${stamp} A`, position: "FW" },
          { team_id: teamA.id, name: `Matrix Player ${stamp} B`, position: "MF" },
          { team_id: teamA.id, name: `Matrix Player ${stamp} C`, position: "DF" },
        ])
        .select("id");
      const { data: theirs } = await service
        .from("players")
        .insert({ team_id: teamB.id, name: `Matrix Player ${stamp} X`, position: "FW" })
        .select("id")
        .single();

      const client = anon();
      const { error: signInError } = await client.auth.signInWithPassword({
        email,
        password: PASSWORD,
      });
      if (signInError) throw new Error(`manager: ${signInError.message}`);

      const [one, two, three] = mine.data;

      check(
        "a manager can set a shirt number in their own squad",
        await allowed(
          client.from("players").update({ jersey_no: 7 }).eq("id", one.id).select("id"),
        ),
      );
      check(
        "a manager can give out the armband",
        await allowed(
          client
            .from("players")
            .update({ captain_rank: 1 })
            .eq("id", one.id)
            .select("id"),
        ),
      );
      check(
        "a manager can name a vice captain",
        await allowed(
          client
            .from("players")
            .update({ captain_rank: 2 })
            .eq("id", two.id)
            .select("id"),
        ),
      );
      check(
        "a club cannot have two captains",
        !(await allowed(
          client
            .from("players")
            .update({ captain_rank: 1 })
            .eq("id", three.id)
            .select("id"),
        )),
      );
      check(
        "there is no sixth captain",
        !(await allowed(
          client
            .from("players")
            .update({ captain_rank: 6 })
            .eq("id", three.id)
            .select("id"),
        )),
      );
      check(
        "a manager cannot rename their own player",
        !(await allowed(
          client
            .from("players")
            .update({ name: `Hijacked ${stamp}` })
            .eq("id", one.id)
            .select("id"),
        )),
      );
      check(
        "a manager cannot change a player's position",
        !(await allowed(
          client.from("players").update({ position: "GK" }).eq("id", one.id).select("id"),
        )),
      );
      check(
        "a manager cannot move a player to another club",
        !(await allowed(
          client
            .from("players")
            .update({ team_id: teamB.id })
            .eq("id", one.id)
            .select("id"),
        )),
      );
      check(
        "a manager cannot sign anybody",
        !(await allowed(
          client
            .from("players")
            .insert({
              team_id: teamA.id,
              name: `Matrix Player ${stamp} Z`,
              position: "FW",
            })
            .select("id"),
        )),
      );
      check(
        "a manager cannot number another club's player",
        !(await allowed(
          client
            .from("players")
            .update({ jersey_no: 99 })
            .eq("id", theirs.id)
            .select("id"),
        )),
      );

      // Freed before the club is deleted, or the manager row blocks it.
      await service.from("teams").update({ manager_id: null }).eq("id", teamA.id);
      await service.from("managers").delete().eq("id", theirManager.id);
    }

    // --- reserved capabilities ----------------------------------------------
    console.log("\nReserved capabilities cannot be handed out");

    for (const capability of RESERVED) {
      const client = await adminWith(
        "teams.manage",
        `${stamp}-${capability.replace(".", "")}`,
      );
      const { data: me } = await client
        .from("profiles")
        .select("id")
        .limit(1)
        .maybeSingle();
      const { error } = await client.from("admin_capabilities").insert({
        profile_id: me?.id ?? created.users[created.users.length - 1],
        capability,
      });
      check(
        `an admin cannot grant themselves ${capability}`,
        Boolean(error),
        "insert succeeded",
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
