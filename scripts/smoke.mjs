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
 * Auth-gated routes are expected to redirect to /login when signed out; that
 * redirect IS the assertion.
 */
const baseIndex = process.argv.indexOf("--base");
const BASE =
  (baseIndex !== -1 ? process.argv[baseIndex + 1] : null) ??
  process.env.SMOKE_BASE_URL ??
  "http://localhost:3000";

/** Text that means a page blew up into an error boundary. */
const FAILURE_MARKERS = [
  "Something went wrong",
  "Application error",
  "This page could not be found",
  "Unhandled Runtime Error",
];

/** @type {{path: string, expect?: string, status?: number, redirectsTo?: string}[]} */
const ROUTES = [
  { path: "/", expect: "Virtual Football Association" },
  { path: "/news", expect: "News" },
  { path: "/competitions", expect: "Competitions" },
  { path: "/fixtures", expect: "Fixtures" },
  { path: "/schedule", expect: "Gameweek" },
  { path: "/results", expect: "Results" },
  { path: "/standings", expect: "Standings" },
  { path: "/teams", expect: "Teams" },
  { path: "/stats", expect: "Statistics" },
  { path: "/rules", expect: "Rules" },
  { path: "/login", expect: "Sign in" },
  { path: "/robots.txt", expect: "Sitemap" },
  { path: "/sitemap.xml", expect: "<urlset" },
  // Signed out, these must bounce to the login page rather than render.
  { path: "/admin", redirectsTo: "/login" },
  { path: "/dashboard", redirectsTo: "/login" },
];

const results = [];

for (const route of ROUTES) {
  const url = `${BASE}${route.path}`;
  const started = Date.now();
  try {
    const response = await fetch(url, { redirect: "manual" });
    const ms = Date.now() - started;

    if (route.redirectsTo) {
      const location = response.headers.get("location") ?? "";
      const ok =
        [301, 302, 303, 307, 308].includes(response.status) &&
        location.includes(route.redirectsTo);
      results.push({
        route: route.path,
        ok,
        ms,
        detail: ok ? `→ ${route.redirectsTo}` : `status ${response.status} → ${location || "(no location)"}`,
      });
      continue;
    }

    const expectedStatus = route.status ?? 200;
    const body = await response.text();
    const failure = FAILURE_MARKERS.find((m) => body.includes(m));
    const missing = route.expect && !body.includes(route.expect);

    results.push({
      route: route.path,
      ok: response.status === expectedStatus && !failure && !missing,
      ms,
      detail:
        response.status !== expectedStatus
          ? `status ${response.status}, expected ${expectedStatus}`
          : failure
            ? `error boundary: "${failure}"`
            : missing
              ? `missing marker "${route.expect}"`
              : `${(body.length / 1024).toFixed(0)}kb`,
    });
  } catch (error) {
    results.push({
      route: route.path,
      ok: false,
      ms: Date.now() - started,
      detail: error.message,
    });
  }
}

const pad = Math.max(...results.map((r) => r.route.length));
for (const r of results) {
  console.log(
    `${r.ok ? "PASS" : "FAIL"}  ${r.route.padEnd(pad)}  ${String(r.ms).padStart(5)}ms  ${r.detail}`,
  );
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed against ${BASE}`);
if (failed.length > 0) process.exitCode = 1;
