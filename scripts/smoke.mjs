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

loadEnv();

const baseIndex = process.argv.indexOf("--base");
const BASE =
  (baseIndex !== -1 ? process.argv[baseIndex + 1] : null) ??
  process.env.SMOKE_BASE_URL ??
  "http://localhost:3000";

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
  { path: "/fixtures", expect: "Fixtures" },
  { path: "/schedule", expect: "Gameweek" },
  { path: "/results", expect: "Results" },
  { path: "/standings", expect: "Standings" },
  { path: "/teams", expect: "Teams" },
  { path: "/stats", expect: "Statistics" },
  { path: "/honours", expect: "Honours" },
  { path: "/seasons", expect: "Seasons" },
  { path: "/rules", expect: "Rules" },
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
  { path: "/admin/managers", expect: "Managers" },
  { path: "/admin/competitions", expect: "Competitions" },
  { path: "/admin/matches", expect: "Matches" },
  { path: "/admin/matches?status=scheduled", expect: "Matches" },
  { path: "/admin/gameweeks", expect: "Gameweek" },
  { path: "/admin/stats", expect: "Leaderboards" },
  { path: "/admin/standings", expect: "Standings" },
  { path: "/admin/news", expect: "News" },
  { path: "/admin/rules", expect: "Rulebook" },
  // The owner sees the close control, which means the pre-flight report built.
  { path: "/admin/seasons", expect: "Close season" },
  { path: "/admin/admins", expect: "Admins" },
];

const MANAGER_ROUTES = [
  { path: "/dashboard", expect: "" },
  { path: "/dashboard/team", expect: "Club branding" },
  { path: "/dashboard/squad", expect: "Squad" },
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
function skip(what, why) {
  skipped.push({ what, why });
  console.log(`SKIP  ${what.padEnd(46)}        ${why}`);
}

function record(route, ok, ms, detail) {
  results.push({ route, ok, ms, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${route.padEnd(46)} ${String(ms).padStart(5)}ms  ${detail}`);
}

async function check(route, cookie) {
  const started = Date.now();
  try {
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
      record(route.path, ok, ms, ok ? `→ ${route.redirectsTo}` : `status ${response.status} → ${location || "(none)"}`);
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
  const { data: season } = await supabase
    .from("seasons")
    .select("id, slug")
    .neq("status", "upcoming")
    .limit(1)
    .maybeSingle();
  if (season) {
    for (const section of ["", "/competitions", "/standings", "/results", "/stats"]) {
      await check({ path: `/seasons/${season.slug}${section}`, expect: "Overview" });
    }
    const { data: competition } = await supabase
      .from("competitions")
      .select("slug")
      .eq("season_id", season.id)
      .limit(1)
      .maybeSingle();
    if (competition) {
      await check({
        path: `/seasons/${season.slug}/competitions/${competition.slug}`,
        expect: "Results",
      });
    } else {
      skip("/seasons/:slug/competitions/:slug", "no competition in that season");
    }
  } else {
    skip("/seasons/:slug (5 routes)", "no season that is not upcoming");
  }

  // The three profile pages — a club, a player, a manager. They share one
  // header component now, so a mistake in it breaks all three at once and
  // nothing else in this file would have noticed.
  const { data: team } = await supabase
    .from("teams")
    .select("slug")
    .limit(1)
    .maybeSingle();
  if (team) await check({ path: `/teams/${team.slug}`, expect: "Squad" });
  else skip("/teams/:slug", "no club in the database");

  const { data: player } = await supabase
    .from("players")
    .select("id, name")
    .limit(1)
    .maybeSingle();
  if (player) await check({ path: `/players/${player.id}`, expect: player.name });
  else skip("/players/:id", "no player in the database");

  const { data: manager } = await supabase
    .from("managers")
    .select("id, name")
    .limit(1)
    .maybeSingle();
  if (manager) await check({ path: `/managers/${manager.id}`, expect: manager.name });
  else skip("/managers/:id", "no manager in the database");

  // An article renders through the shared markdown renderer, so a parser
  // regression shows up as a broken page rather than as odd-looking text.
  const { data: article } = await supabase
    .from("news")
    .select("slug")
    .eq("status", "published")
    .limit(1)
    .maybeSingle();
  if (article) {
    await check({ path: `/news/${article.slug}`, expect: "All news" });
  } else {
    skip("/news/:slug", "no published article");
  }
}

const adminCookie = await signIn(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
if (adminCookie) {
  console.log("\nSigned in as the owner\n");
  for (const route of ADMIN_ROUTES) await check(route, adminCookie);

  // The competition hub and a match page are the two heaviest admin renders,
  // so pull real ids rather than skipping them.
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false } },
  );
  const { data: competition } = await supabase
    .from("competitions")
    .select("slug")
    .limit(1)
    .maybeSingle();
  if (competition) {
    await check({ path: `/admin/competitions/${competition.slug}`, expect: "Settings" }, adminCookie);
  }
  const { data: match } = await supabase.from("matches").select("id").limit(1).maybeSingle();
  if (match) {
    await check({ path: `/admin/matches/${match.id}`, expect: "Gameweek" }, adminCookie);
  }
} else {
  console.log("\n  SKIP admin pass — set ADMIN_EMAIL and ADMIN_PASSWORD to render admin routes");
}

const managerCookie = await signIn(
  process.env.SMOKE_MANAGER_EMAIL,
  process.env.SMOKE_MANAGER_PASSWORD,
);
if (managerCookie) {
  console.log("\nSigned in as a manager\n");
  for (const route of MANAGER_ROUTES) await check(route, managerCookie);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed against ${BASE}`);

// Loudly, and non-zero: the seed data is meant to be there, so a route that
// could not be built is a broken environment, not a smaller suite.
if (skipped.length > 0) {
  const plural = skipped.length === 1 ? "" : "s";
  console.log(`\n${skipped.length} check${plural} SKIPPED — the suite did not cover:`);
  for (const s of skipped) console.log(`  ${s.what} — ${s.why}`);
}

if (failed.length > 0 || skipped.length > 0) process.exitCode = 1;
