#!/usr/bin/env node
/**
 * Proves the filters filter.
 *
 * A search box that renders is not a search box that works, and the failure is
 * quiet: a filter that is silently ignored shows the full list, which looks
 * exactly like a filter that matched everything. So each list is asked three
 * questions against real data:
 *
 *   1. a term taken from a row actually in the list narrows it, and that row
 *      survives
 *   2. a term matching nothing empties it — rather than falling back to
 *      everything, which is the failure mode that hides a broken filter
 *   3. a hand-edited `?sort=` does not error, because the sort column reaches
 *      a SQL `order by` and must never be whatever the URL said
 *
 *   SMOKE_BASE_URL=http://localhost:3001 node scripts/filter-check.mjs
 */

import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv } from "./lib/env.mjs";
import { BASE, assertOurApp } from "./lib/base-url.mjs";
import { signInCookie } from "./lib/session.mjs";

loadEnv();

const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
);

const db = createClient(
  NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY ?? NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: false } },
);

/** A term nothing can match, without tripping the escaping. */
const NONSENSE = "zzqxwv";

let passed = 0;
const failed = [];

function check(name, ok, detail = "") {
  if (ok) {
    passed++;
    console.log(`PASS  ${name}`);
  } else {
    failed.push(name);
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function get(path, cookie) {
  const response = await fetch(`${BASE}${path}`, {
    headers: cookie ? { cookie } : {},
    cache: "no-store",
    redirect: "manual",
  });
  return { status: response.status, body: await response.text() };
}

/**
 * How many rows the list rendered.
 *
 * The empty state sits inside a table row so it can span the columns, so a
 * list showing "nothing matched" still contains one `table-row`. `isEmpty`
 * is the honest question, and the two together separate "no results" from
 * "the filter was ignored".
 */
function rowCount(html) {
  if (isEmpty(html)) return 0;
  const body = html.slice(html.indexOf('data-slot="table-body"'));
  return (body.match(/data-slot="table-row"/g) ?? []).length;
}

/** Did the page render the empty state? */
function isEmpty(html) {
  return html.includes('data-empty="true"');
}

/**
 * One list, three questions.
 *
 * `term` has to come from the data rather than be invented, or the test only
 * proves the page renders when nothing matches.
 */
async function assertList({ name, path, term, count = rowCount, cookie }) {
  const separator = path.includes("?") ? "&" : "?";

  const all = await get(path, cookie);
  if (all.status !== 200) {
    check(`${name}: reachable`, false, `status ${all.status}`);
    return;
  }
  const total = count(all.body);
  check(`${name}: has rows to filter`, total > 0, `${total} rows`);
  if (total === 0) return;

  const hit = await get(`${path}${separator}q=${encodeURIComponent(term)}`, cookie);
  const narrowed = count(hit.body);
  check(
    `${name}: "${term}" narrows ${total} → ${narrowed}`,
    hit.status === 200 && narrowed > 0 && narrowed < total,
    `status ${hit.status}, ${narrowed} rows`,
  );

  const miss = await get(`${path}${separator}q=${NONSENSE}`, cookie);
  check(
    `${name}: a term matching nothing empties the list`,
    miss.status === 200 && count(miss.body) === 0 && isEmpty(miss.body),
    `${count(miss.body)} rows, empty state ${isEmpty(miss.body) ? "shown" : "missing"}` +
      ` — a filter that is silently ignored returns the full list instead`,
  );

  const evil = await get(
    `${path}${separator}sort=${encodeURIComponent("name; drop table teams")}&dir=sideways`,
    cookie,
  );
  check(
    `${name}: a hand-edited sort is refused, not run`,
    evil.status === 200 && count(evil.body) === total,
    `status ${evil.status}`,
  );
}

await assertOurApp();

const cookie = await signInCookie({
  url: NEXT_PUBLIC_SUPABASE_URL,
  key: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});

if (!cookie) {
  console.error("\nCould not sign in — set ADMIN_EMAIL and ADMIN_PASSWORD.\n");
  process.exit(1);
}

// Terms come from the database so the assertions are about real rows.
const { data: team } = await db.from("teams").select("name").limit(1).maybeSingle();
const { data: player } = await db.from("players").select("name").limit(1).maybeSingle();
const { data: manager } = await db.from("managers").select("name").limit(1).maybeSingle();
const { data: article } = await db.from("news").select("title").limit(1).maybeSingle();

console.log("\nAdmin lists\n");

if (team) {
  await assertList({
    name: "/admin/teams",
    path: "/admin/teams",
    // A prefix, not the whole name: an exact match would pass even if the
    // filter were doing equality rather than contains.
    term: team.name.slice(0, 4),
    cookie,
  });
}

if (player) {
  await assertList({
    name: "/admin/players",
    path: "/admin/players",
    term: player.name.slice(0, 4),
    cookie,
  });
}

if (manager) {
  await assertList({
    name: "/admin/managers",
    path: "/admin/managers",
    term: manager.name.slice(0, 4),
    cookie,
  });
}

if (article) {
  await assertList({
    name: "/admin/news",
    path: "/admin/news",
    term: article.title.slice(0, 5),
    cookie,
  });
}

if (team) {
  await assertList({
    name: "/admin/matches",
    path: "/admin/matches",
    term: team.name.slice(0, 4),
    cookie,
  });
}

console.log(`\n${passed} passed, ${failed.length} failed`);
if (failed.length > 0) process.exitCode = 1;
