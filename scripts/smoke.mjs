/**
 * Headless smoke test over every route.
 *
 * Replaces clicking through the site: fetches each URL, asserts the status code
 * and that the HTML contains the marker it should and none of the error-boundary
 * text it shouldn't. Runs in seconds, no browser.
 *
 *   npm run dev                     (in one terminal)
 *   node scripts/smoke.mjs          (in another)
 *   node scripts/smoke.mjs --base https://vfa.example.com
 *
 * When ADMIN_EMAIL / ADMIN_PASSWORD are set it also signs in and renders every
 * admin page. That second pass exists because an anonymous request never gets
 * past the proxy — it redirects to /login — so admin pages were going entirely
 * unexecuted, and a module-level error in an admin route slipped through a
 * green run once already.
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "./lib/env.mjs";
import { BASE, assertOurApp } from "./lib/base-url.mjs";

loadEnv();

/** Text that means a page blew up into an error boundary. */
const FAILURE_MARKERS = [
  "Something went wrong",
  "This admin page failed to load",
  "Application error",
  "This page could not be found",
  "Unhandled Runtime Error",
];

const PUBLIC_ROUTES = [
  { path: "/", expect: "Virtual Football Alliance" },
  { path: "/news", expect: "News" },
  { path: "/competitions", expect: "Competitions" },
  { path: "/matchday", expect: "Matchday" },
  { path: "/fixtures", expect: "Fixtures" },
  { path: "/schedule", expect: "Gameweek" },
  { path: "/results", expect: "Results" },
  { path: "/standings", expect: "Standings" },
  { path: "/teams", expect: "Teams" },
  { path: "/players", expect: "Players" },
  { path: "/managers", expect: "Managers" },
  { path: "/stats", expect: "Statistics" },
  { path: "/honours", expect: "Honours" },
  { path: "/records", expect: "Records" },
  { path: "/seasons", expect: "Seasons" },
  { path: "/rules", expect: "Rules" },
  { path: "/search", expect: "Search" },
  { path: "/login", expect: "Sign in" },
  { path: "/robots.txt", expect: "Sitemap" },
  { path: "/sitemap.xml", expect: "<urlset" },
  // Signed out, these must bounce to the login page rather than render.
  { path: "/admin", redirectsTo: "/login" },
  { path: "/dashboard", redirectsTo: "/login" },
];

const ADMIN_ROUTES = [
  { path: "/admin", expect: "Overview" },
  { path: "/admin/teams", expect: "Teams" },
  { path: "/admin/players", expect: "Players" },
  { path: "/admin/players?squad=free", expect: "Players" },
  { path: "/admin/managers", expect: "Managers" },
  { path: "/admin/competitions", expect: "Competitions" },
  { path: "/admin/matches", expect: "Matches" },
  { path: "/admin/matches?status=scheduled", expect: "Matches" },
  { path: "/admin/gameweeks", expect: "Gameweek" },
  { path: "/admin/awards", expect: "Awards" },
  { path: "/admin/stats", expect: "Leaderboards" },
  { path: "/admin/standings", expect: "Standings" },
  { path: "/admin/news", expect: "News" },
  { path: "/admin/rules", expect: "Rulebook" },
  // The owner sees the close control, which means the pre-flight report built.
  { path: "/admin/seasons", expect: "Close season" },
  { path: "/admin/admins", expect: "Admins" },
  { path: "/admin/audit", expect: "Activity log" },
  { path: "/admin/chat", expect: "Assistant" },
];

const MANAGER_ROUTES = [
  { path: "/dashboard", expect: "Squad" },
  { path: "/dashboard/team", expect: "Club branding" },
  { path: "/dashboard/squad", expect: "Squad" },
  { path: "/dashboard/profile", expect: "My profile" },
];

const results = [];

const skipped = [];

/**
 * A route we could not build because the data it needs was not there.
 *
 * Worth its own channel: a run that quietly dropped six data-driven routes
 * still printed "37/37 passed", which reads exactly like a clean run — and is
 * how an untested page reaches a commit message as a verified one.
 */
function skip(what, why, { fatal = true } = {}) {
  skipped.push({ what, why, fatal });
  console.log(`SKIP  ${what.padEnd(46)}        ${why}`);
}

/**
 * Run a lookup that decides whether a dynamic route can be built.
 *
 * The point is the error branch. `const { data } = await query` reads a failed
 * query as an empty one, which is how a run loses six checks and still prints
 * a clean summary.
 */
async function one(what, ifEmpty, query) {
  const { data, error } = await query;
  if (error) {
    skip(what, `lookup failed — ${error.message}`);
    return null;
  }
  if (!data) {
    skip(what, ifEmpty);
    return null;
  }
  return data;
}

function record(route, ok, ms, detail) {
  results.push({ route, ok, ms, detail });
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${route.padEnd(46)} ${String(ms).padStart(5)}ms  ${detail}`,
  );
}

async function check(route, cookie) {
  const started = Date.now();
  try {
    await assertOurApp();
    const response = await fetch(`${BASE}${route.path}`, {
      redirect: "manual",
      headers: cookie ? { cookie } : {},
    });
    const ms = Date.now() - started;

    if (route.redirectsTo) {
      const location = response.headers.get("location") ?? "";
      const ok =
        [301, 302, 303, 307, 308].includes(response.status) &&
        location.includes(route.redirectsTo);
      record(
        route.path,
        ok,
        ms,
        ok
          ? `→ ${route.redirectsTo}`
          : `status ${response.status} → ${location || "(none)"}`,
      );
      return;
    }

    const body = await response.text();
    const failure = FAILURE_MARKERS.find((m) => body.includes(m));
    const missing = route.expect && !body.includes(route.expect);

    record(
      route.path,
      response.status === 200 && !failure && !missing,
      ms,
      response.status !== 200
        ? `status ${response.status}`
        : failure
          ? `error boundary: "${failure}"`
          : missing
            ? `missing marker "${route.expect}"`
            : `${(body.length / 1024).toFixed(0)}kb`,
    );
  } catch (error) {
    record(route.path, false, Date.now() - started, error.message);
  }
}

/**
 * Build the auth cookie the way @supabase/ssr writes it: the session as JSON,
 * base64url-encoded behind a `base64-` prefix, split into numbered chunks once
 * the encoded value passes 3180 characters.
 */
function sessionCookie(session) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const ref = new URL(url).hostname.split(".")[0];
  const key = `sb-${ref}-auth-token`;

  const json = JSON.stringify(session);
  const value =
    "base64-" +
    Buffer.from(json, "utf8")
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

  if (encodeURIComponent(value).length <= 3180) {
    return `${key}=${encodeURIComponent(value)}`;
  }

  const chunks = [];
  let rest = value;
  while (rest.length > 0) {
    let size = rest.length;
    while (encodeURIComponent(rest.slice(0, size)).length > 3180) size -= 32;
    chunks.push(rest.slice(0, size));
    rest = rest.slice(size);
  }
  return chunks
    .map((chunk, index) => `${key}.${index}=${encodeURIComponent(chunk)}`)
    .join("; ");
}

async function signIn(email, password) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !email || !password) return null;

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    console.log(`  (could not sign in as ${email}: ${error?.message ?? "no session"})`);
    return null;
  }
  return sessionCookie(data.session);
}

console.log("Anonymous\n");
for (const route of PUBLIC_ROUTES) await check(route);

// The archive shares its views with the live pages, so render one season
// through every one of them — a broken basePath only shows up here.
{
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false } },
  );
  const season = await one(
    "/seasons/:slug (5 routes)",
    "no season that is not upcoming",
    supabase
      .from("seasons")
      .select("id, slug")
      .neq("status", "upcoming")
      .limit(1)
      .maybeSingle(),
  );
  if (season) {
    for (const section of ["", "/competitions", "/standings", "/results", "/stats"]) {
      await check({ path: `/seasons/${season.slug}${section}`, expect: "Overview" });
    }
    const competition = await one(
      "/seasons/:slug/competitions/:slug",
      "no competition in that season",
      supabase
        .from("competitions")
        .select("slug")
        .eq("season_id", season.id)
        .limit(1)
        .maybeSingle(),
    );
    if (competition) {
      await check({
        path: `/seasons/${season.slug}/competitions/${competition.slug}`,
        expect: "Results",
      });
    }
  }

  // The three profile pages — a club, a player, a manager. They share one
  // header component now, so a mistake in it breaks all three at once and
  // nothing else in this file would have noticed.
  const team = await one(
    "/teams/:slug",
    "no club in the database",
    supabase.from("teams").select("slug").limit(1).maybeSingle(),
  );
  if (team) await check({ path: `/teams/${team.slug}`, expect: "Squad" });

  const player = await one(
    "/players/:id",
    "no player in the database",
    supabase.from("players").select("id, name").limit(1).maybeSingle(),
  );
  if (player) await check({ path: `/players/${player.id}`, expect: player.name });

  const manager = await one(
    "/managers/:id",
    "no manager in the database",
    supabase.from("managers").select("id, name").limit(1).maybeSingle(),
  );
  if (manager) await check({ path: `/managers/${manager.id}`, expect: manager.name });

  // An article renders through the shared markdown renderer, so a parser
  // regression shows up as a broken page rather than as odd-looking text.
  // A match finally has a page of its own; nothing else in this file opens one.
  const playedMatch = await one(
    "/matches/:id",
    "no played match in the database",
    supabase.from("matches").select("id").eq("status", "played").limit(1).maybeSingle(),
  );
  if (playedMatch) {
    await check({ path: `/matches/${playedMatch.id}`, expect: "Full time" });
  }

  /*
    A leg's page, which since 0025 carries the tie: "Leg 2 of 2" beside the
    round, the aggregate, and who went through. It is the one page on the site
    that shows a match and the thing it was half of at once.
  */
  const secondLeg = await one(
    "/matches/:leg",
    "no two-legged tie in the database",
    supabase
      .from("matches")
      .select("id")
      .eq("leg", 2)
      .eq("status", "played")
      .limit(1)
      .maybeSingle(),
  );
  if (secondLeg) {
    await check({ path: `/matches/${secondLeg.id}`, expect: "on aggregate" });
  }

  /*
    A supermatch — the third match Season 8 played when a tie finished level.

    It is an ordinary knockout match in every visible way, so the page has one
    job this check exists for: saying which tie it settled. Without it the cup
    reads as a semi-final somebody played three times.
  */
  const decided = await one(
    "/matches/:supermatch",
    "no tie settled by a supermatch",
    supabase
      .from("matches")
      .select("decider_match_id")
      .not("decider_match_id", "is", null)
      .limit(1)
      .maybeSingle(),
  );
  if (decided) {
    await check({
      path: `/matches/${decided.decider_match_id}`,
      expect: "Supermatch",
    });
  }

  const article = await one(
    "/news/:slug",
    "no published article",
    supabase.from("news").select("slug").eq("status", "published").limit(1).maybeSingle(),
  );
  if (article) {
    await check({ path: `/news/${article.slug}`, expect: "All news" });
  }
}

const adminCookie = await signIn(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
if (adminCookie) {
  console.log("\nSigned in as the owner\n");
  for (const route of ADMIN_ROUTES) await check(route, adminCookie);

  /*
    The squad builder is where a season starts, so it is worth a fetch — and
    it needs a club that exists, which is why it is discovered here rather
    than written into the list above.
  */
  {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SECRET_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      { auth: { persistSession: false } },
    );

    const club = await one(
      "/admin/teams/:id/squad",
      "no club to open a squad for",
      supabase.from("teams").select("id, name").limit(1).maybeSingle(),
    );

    if (club) {
      await check(
        { path: `/admin/teams/${club.id}/squad`, expect: club.name },
        adminCookie,
      );
    }
  }

  // The competition hub and a match page are the two heaviest admin renders,
  // so pull real ids rather than skipping them.
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false } },
  );
  /*
    A competition in a season that is still open.

    A closed season's competition page is deliberately read-only, so it has no
    "Settings" on it. Taking whatever `competitions` returned first was fine
    while Season 09 held four of them, and started failing the moment it was
    emptied and the first row became a Season 01 one.
  */
  const competition = await one(
    "/admin/competitions/:slug",
    "no competition in a season that is still open",
    supabase
      .from("competitions")
      .select("slug, seasons!inner(status)")
      .neq("seasons.status", "completed")
      .limit(1)
      .maybeSingle(),
  );
  if (competition) {
    await check(
      { path: `/admin/competitions/${competition.slug}`, expect: "Settings" },
      adminCookie,
    );
  }
  const match = await one(
    "/admin/matches/:id",
    "no match in the database",
    supabase.from("matches").select("id").limit(1).maybeSingle(),
  );
  if (match) {
    await check({ path: `/admin/matches/${match.id}`, expect: "Gameweek" }, adminCookie);
  }

  /*
    A tie and one of its legs, which are two different pages since 0025: the
    tie links down to its legs and holds no score boxes, the leg is an ordinary
    match page that links back up. Both are reached only through a uuid, so
    neither is in the static list above and neither was ever fetched.
  */
  const tie = await one(
    "/admin/matches/:tie",
    "no two-legged tie in the database",
    supabase.from("matches").select("id").eq("is_two_legged", true).limit(1).maybeSingle(),
  );
  if (tie) {
    await check({ path: `/admin/matches/${tie.id}`, expect: "Both legs" }, adminCookie);

    const leg = await one(
      "/admin/matches/:leg",
      "a tie with no legs",
      supabase.from("matches").select("id").eq("tie_id", tie.id).limit(1).maybeSingle(),
    );
    if (leg) {
      await check({ path: `/admin/matches/${leg.id}`, expect: "The tie" }, adminCookie);
    }
  }
} else {
  skip(
    `admin pass (${ADMIN_ROUTES.length} routes + 4 dynamic)`,
    "could not sign in — set ADMIN_EMAIL and ADMIN_PASSWORD",
    { fatal: false },
  );
}

const managerCookie = await signIn(
  process.env.SMOKE_MANAGER_EMAIL,
  process.env.SMOKE_MANAGER_PASSWORD,
);
if (managerCookie) {
  console.log("\nSigned in as a manager\n");
  for (const route of MANAGER_ROUTES) await check(route, managerCookie);
} else {
  skip(
    `manager pass (${MANAGER_ROUTES.length} routes)`,
    "could not sign in — set SMOKE_MANAGER_EMAIL and SMOKE_MANAGER_PASSWORD",
    { fatal: false },
  );
}

const failed = results.filter((r) => !r.ok);
console.log(
  `\n${results.length - failed.length}/${results.length} passed against ${BASE}`,
);

// A pass rate means nothing without the denominator it was measured over,
// so anything not covered is named right under it.
if (skipped.length > 0) {
  const plural = skipped.length === 1 ? "" : "s";
  console.log(`\n${skipped.length} check${plural} NOT COVERED:`);
  for (const s of skipped) {
    console.log(`  ${s.fatal ? "✗" : "·"} ${s.what} — ${s.why}`);
  }
}

// Seed data that is missing is a broken environment. Credentials that were
// never provided are documented as optional, so they warn instead.
const fatalSkips = skipped.filter((s) => s.fatal);
if (failed.length > 0 || fatalSkips.length > 0) process.exitCode = 1;
