/**
 * What a link to this site looks like when someone pastes it somewhere.
 *
 *   node scripts/og-check.mjs
 *   node scripts/og-check.mjs --base https://vfa-efootball-v2beta.vercel.app
 *
 * Every failure this catches has already happened here once:
 *
 * - `og:url` and the sitemap pointed at `http://localhost:3000` on the live
 *   deployment for as long as it existed, because `NEXT_PUBLIC_SITE_URL` was
 *   never set on the host and the fallback was a developer's laptop.
 * - Every page shared to X under the same generic title, because the root
 *   layout spelled out `twitter.title` and Next only fills that in from
 *   `openGraph` where it is absent.
 * - A club page carried no image at all: its metadata mentioned `images`, so
 *   the generated card was skipped, and the value worked out to undefined
 *   because the club had no crest.
 *
 * None of them break a page. All of them are only visible in the preview.
 */
import { BASE, assertOurApp } from "./lib/base-url.mjs";

let passed = 0;
let failed = 0;

/** Not failures, but worth saying out loud — see the origin check below. */
const notes = [];

function check(what, ok, detail = "") {
  if (ok) {
    passed++;
    console.log(`PASS  ${what}`);
  } else {
    failed++;
    console.log(`FAIL  ${what}${detail ? ` — ${detail}` : ""}`);
  }
}

/** Meta tags, by property or name. */
function meta(html) {
  const tags = {};
  const pattern =
    /<meta\s+(?:property|name)="((?:og|twitter):[^"]+)"\s+content="([^"]*)"/g;
  let match;
  while ((match = pattern.exec(html)) !== null) {
    if (!(match[1] in tags)) tags[match[1]] = match[2];
  }
  return tags;
}

async function get(path) {
  const response = await fetch(`${BASE}${path}`, { redirect: "follow" });
  return { status: response.status, body: await response.text() };
}

const GENERIC = "VFA — Virtual Football Alliance";

/**
 * One page's share card.
 *
 * `distinct` means the page must name itself rather than inherit the site
 * title — a match card that says "VFA" tells nobody which match it is.
 */
async function assertCard({ name, path, distinct = true }) {
  const page = await get(path);
  if (page.status !== 200) {
    check(`${name}: reachable`, false, `status ${page.status}`);
    return;
  }

  const tags = meta(page.body);
  const image = tags["og:image"];

  check(`${name}: has an og:image`, Boolean(image), "no image — the link shares as text");
  check(
    `${name}: og:title is the page, not the site`,
    !distinct || (tags["og:title"] && tags["og:title"] !== GENERIC),
    `og:title ${JSON.stringify(tags["og:title"] ?? null)}`,
  );
  check(
    `${name}: twitter:title follows og:title`,
    tags["twitter:title"] === tags["og:title"],
    `twitter ${JSON.stringify(tags["twitter:title"] ?? null)}`,
  );

  /*
    og:url is what Facebook and friends treat as the page's real address, so a
    page naming somewhere else has its shares counted against that other place.
    The home page named `/index` — the root route's internal path — for exactly
    one deploy, which is what this line is here to prevent.
  */
  const expected = new URL(path, BASE);
  const declared = tags["og:url"] ? new URL(tags["og:url"]) : null;
  check(
    `${name}: og:url is this page`,
    declared !== null &&
      declared.pathname.replace(/\/$/, "") === expected.pathname.replace(/\/$/, ""),
    `og:url ${JSON.stringify(tags["og:url"] ?? null)}`,
  );

  if (!image) return;

  check(
    `${name}: og:image is absolute`,
    /^https?:\/\//.test(image),
    "a scraper cannot resolve a relative path",
  );

  /*
    A card should be advertised at the origin it is served from. Where it is
    not, `metadataBase` disagrees with reality — which is what the beta
    deployment did, telling every scraper the image lived on localhost.

    Locally that mismatch is usually only `NEXT_PUBLIC_SITE_URL` still naming
    port 3000 while the dev server is on another, so it is reported as a note
    and the image is fetched from wherever this check is pointed instead.
  */
  const origin = new URL(image).origin;
  if (BASE.includes("localhost")) {
    if (origin !== new URL(BASE).origin) {
      notes.push(`${name}: og:image points at ${origin}, not ${BASE}`);
    }
  } else {
    check(
      `${name}: og:image is served from this site`,
      origin === new URL(BASE).origin,
      image,
    );
  }

  const target = new URL(image);
  const response = await fetch(new URL(target.pathname + target.search, BASE));
  const type = response.headers.get("content-type") ?? "";
  const length = Number(response.headers.get("content-length") ?? 0);

  check(
    `${name}: the image loads`,
    response.status === 200 && type.startsWith("image/"),
    `status ${response.status}, ${type || "no content-type"}`,
  );

  // WhatsApp gives up on a preview over roughly 300KB and shows no picture.
  if (length > 0) {
    check(
      `${name}: under 300KB (${Math.round(length / 1024)}KB)`,
      length <= 300 * 1024,
      `${Math.round(length / 1024)}KB is too heavy for WhatsApp`,
    );
  }
}

await assertOurApp();

console.log(`\nShare cards on ${BASE}\n`);

// A page with no card of its own must still inherit the banner.
await assertCard({ name: "/", path: "/", distinct: false });
await assertCard({ name: "/records", path: "/records" });
await assertCard({ name: "/seasons", path: "/seasons" });

/** The detail pages, each of which draws its own card. */
const first = (html, pattern) => (html.match(pattern) ?? [])[1] ?? null;

const results = await get("/results?season=all");
const matchId = first(results.body, /\/matches\/([0-9a-f-]{36})/);
if (matchId) {
  await assertCard({ name: "a match", path: `/matches/${matchId}` });
} else {
  check("a match: found one to check", false, "no match link on /results");
}

const teams = await get("/teams");
const teamSlug = first(teams.body, /\/teams\/([a-z0-9-]+)"/);
if (teamSlug) {
  await assertCard({ name: "a club", path: `/teams/${teamSlug}` });
} else {
  check("a club: found one to check", false, "no club link on /teams");
}

const seasons = await get("/seasons");
const seasonSlug = first(seasons.body, /\/seasons\/(season-[0-9]+)"/);
if (seasonSlug) {
  await assertCard({ name: "a season", path: `/seasons/${seasonSlug}` });
}

const competitions = await get("/competitions");
const competitionSlug = first(competitions.body, /\/competitions\/([a-z0-9-]+)"/);
if (competitionSlug) {
  await assertCard({ name: "a competition", path: `/competitions/${competitionSlug}` });
}

// robots and the sitemap are the same setting seen from a different angle.
const robots = await get("/robots.txt");
check(
  "robots.txt does not advertise localhost",
  !robots.body.includes("localhost") || BASE.includes("localhost"),
  robots.body.split("\n").find((line) => line.includes("localhost")) ?? "",
);

for (const note of notes) console.log(`NOTE  ${note}`);

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
