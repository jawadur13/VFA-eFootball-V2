#!/usr/bin/env node
/**
 * Finds what would push a page wider than a phone.
 *
 * This reads the HTML the server actually rendered, not the source, so it sees
 * the classes that survived every `cn()` merge and conditional — which is where
 * a responsive prefix usually goes missing.
 *
 * **What it is not.** It cannot lay anything out, so it reports *candidates*,
 * not defects: an element that is 560px wide is only a bug if nothing above it
 * scrolls. Every hit needs a human to look at the code. A clean run means the
 * known hazards are absent, not that the page is proven to fit.
 *
 *   SMOKE_BASE_URL=http://localhost:3001 node scripts/responsive-check.mjs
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

/** The narrowest phone worth supporting. */
const VIEWPORT = 360;

const PUBLIC_ROUTES = [
  "/",
  "/news",
  "/competitions",
  "/matchday",
  "/fixtures",
  "/schedule",
  "/results",
  "/standings",
  "/teams",
  "/players",
  "/managers",
  "/stats",
  "/honours",
  "/records",
  "/seasons",
  "/rules",
  "/login",
  "/search?q=man",
];

const ADMIN_ROUTES = [
  "/admin",
  "/admin/teams",
  "/admin/players",
  "/admin/managers",
  "/admin/competitions",
  "/admin/matches",
  "/admin/gameweeks",
  "/admin/stats",
  "/admin/standings",
  "/admin/news",
  "/admin/seasons",
  "/admin/admins",
  "/admin/chat",
];

const BREAKPOINT = /^(sm|md|lg|xl|2xl):/;

/**
 * Each rule takes one class token and says why it is a hazard, or null.
 *
 * A class carrying a breakpoint prefix is never a hazard: `sm:grid-cols-3`
 * only applies from 640px up, which is the whole point of it.
 */
const RULES = [
  {
    name: "multi-column grid with no single-column base",
    /**
     * Two columns on a phone is a layout, not a bug — a pair of stat tiles, or
     * a home/away score pair, reads better side by side than stacked, and every
     * one of those here was deliberate. Three is where it goes wrong: at 360px
     * three tracks leave about 69px of content each, and a grid track cannot
     * shrink below its longest unbreakable word. That is what took the player
     * page sideways, on the word "Involvement".
     */
    test(token) {
      const m = /^grid-cols-(\d+)$/.exec(token);
      if (!m || Number(m[1]) < 2) return null;
      const columns = Number(m[1]);
      const each = Math.round((VIEWPORT - 32 - (columns - 1) * 16) / columns);
      return {
        note: columns === 2,
        text: `${token} at every width — ${columns} columns of about ${each}px on a ${VIEWPORT}px screen`,
      };
    },
  },
  {
    name: "width wider than the viewport",
    clippable: true,
    test(token) {
      const m = /^(min-w|w)-\[(\d+)px\]$/.exec(token);
      if (!m || Number(m[2]) <= VIEWPORT) return null;
      return `${token} is wider than ${VIEWPORT}px — fine only inside something that scrolls`;
    },
  },
  {
    name: "width in rem wider than the viewport",
    clippable: true,
    test(token) {
      const m = /^(min-w|w)-\[(\d+(?:\.\d+)?)rem\]$/.exec(token);
      if (!m || Number(m[2]) * 16 <= VIEWPORT) return null;
      return `${token} is ${Number(m[2]) * 16}px — fine only inside something that scrolls`;
    },
  },
  {
    name: "fixed flex-basis on a row",
    clippable: true,
    test(token) {
      const m = /^basis-\[(\d+)px\]$/.exec(token);
      if (!m || Number(m[1]) <= VIEWPORT) return null;
      return `${token} cannot shrink below ${m[1]}px`;
    },
  },
];

/**
 * Every class attribute, with whether anything above it scrolls.
 *
 * A width wider than the screen is only a defect if nothing clips it, and
 * almost every wide thing here is deliberately inside `overflow-x-auto` — a
 * standings table is 560px because seven columns of football cannot be
 * usefully squeezed into 360. Without this the tool reports those as hits and
 * teaches you to ignore it.
 */
function classLists(html) {
  const out = [];
  for (const match of html.matchAll(/\sclass="([^"]*)"/g)) {
    const before = html.slice(Math.max(0, match.index - 600), match.index);
    const opens = [...before.matchAll(/<[a-z]+[^>]*class="([^"]*)"[^>]*>/g)];
    const scrolls = opens.some(([, cls]) =>
      /overflow-(x-)?(auto|scroll|hidden)/.test(cls),
    );
    out.push({ value: match[1], scrolls });
  }
  return out;
}

/**
 * A `<table>` with nothing scrollable around it.
 *
 * Tables are the one element that sets its own width from its content, so a
 * seven-column standings table on a phone pushes the whole document sideways
 * unless an ancestor clips it.
 */
function unscrolledTables(html) {
  const hits = [];
  let index = html.indexOf("<table");
  while (index !== -1) {
    const tag = html.slice(index, html.indexOf(">", index) + 1);
    /*
      Skip React's streaming scaffolding.

      A page that streams sends its later chunks as `<table hidden id="S:3">`
      fragments that an inline script then moves into place. They are not in
      the rendered document and have no wrapper, so every one of them looked
      like an unscrolled table: pointed at production, where the response is
      still streaming when it is read, this reported 101 hazards on pages that
      had none locally.
    */
    if (/\shidden(\s|>|=)/.test(tag)) {
      index = html.indexOf("<table", index + 1);
      continue;
    }
    // Look back far enough to catch a wrapper two or three levels up.
    const before = html.slice(Math.max(0, index - 600), index);
    const opens = [...before.matchAll(/<div[^>]*class="([^"]*)"[^>]*>/g)];
    const scrolls = opens.some(([, cls]) =>
      /overflow-(x-)?(auto|scroll|hidden)/.test(cls),
    );
    if (!scrolls) hits.push(html.slice(index, index + 120).replace(/\s+/g, " "));
    index = html.indexOf("<table", index + 1);
  }
  return hits;
}

async function inspect(path, cookie) {
  const response = await fetch(`${BASE}${path}`, {
    headers: cookie ? { cookie } : {},
    cache: "no-store",
    redirect: "manual",
  });

  if (response.status !== 200) {
    return { path, status: response.status, findings: [] };
  }

  const html = await response.text();
  const findings = [];
  const seen = new Set();

  for (const { value, scrolls } of classLists(html)) {
    for (const token of value.split(/\s+/)) {
      if (!token || BREAKPOINT.test(token)) continue;
      for (const rule of RULES) {
        if (rule.clippable && scrolls) continue;
        const result = rule.test(token);
        if (!result) continue;
        const why = typeof result === "string" ? result : result.text;
        const note = typeof result === "string" ? false : result.note;
        if (!seen.has(why)) {
          seen.add(why);
          findings.push({ rule: rule.name, why, note });
        }
      }
    }
  }

  for (const table of unscrolledTables(html)) {
    const why = `a <table> with no scrolling ancestor — ${table.slice(0, 70)}…`;
    if (!seen.has(why)) {
      seen.add(why);
      findings.push({ rule: "table that sets its own width", why });
    }
  }

  // The one thing that makes every other measurement meaningless.
  if (!/name="viewport"/.test(html)) {
    findings.push({
      rule: "no viewport meta",
      why: "without it a phone renders at 980px and scales down",
    });
  }

  return { path, status: 200, findings };
}

await assertOurApp();

const pages = [];
for (const path of PUBLIC_ROUTES) pages.push(await inspect(path));

/**
 * The detail pages, which the list pages do not stand in for: a profile is a
 * flex-wrap banner and the admin match page is two columns of form.
 */
const db = createClient(
  NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY ?? NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: false } },
);

const dynamic = [];
const first = async (table, columns) => {
  const { data, error } = await db.from(table).select(columns).limit(1).maybeSingle();
  if (error) {
    console.log(`  could not look up a ${table} row — ${error.message}`);
    return null;
  }
  return data;
};

const team = await first("teams", "slug");
if (team) dynamic.push(`/teams/${team.slug}`);
const player = await first("players", "id");
if (player) dynamic.push(`/players/${player.id}`);
const manager = await first("managers", "id");
if (manager) dynamic.push(`/managers/${manager.id}`);
const article = await first("news", "slug");
if (article) dynamic.push(`/news/${article.slug}`);
const competition = await first("competitions", "slug");
if (competition) dynamic.push(`/competitions/${competition.slug}`);
// The scoreline is two clubs and a score in one row — the layout most likely
// to run out of width on a phone.
const playedMatch = await first("matches", "id");
if (playedMatch) dynamic.push(`/matches/${playedMatch.id}`);

for (const path of dynamic) pages.push(await inspect(path));

const adminCookie = await signInCookie({
  url: NEXT_PUBLIC_SUPABASE_URL,
  key: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});
if (adminCookie) {
  for (const path of ADMIN_ROUTES) pages.push(await inspect(path, adminCookie));
  if (competition) {
    pages.push(await inspect(`/admin/competitions/${competition.slug}`, adminCookie));
  }
  const match = await first("matches", "id");
  if (match) pages.push(await inspect(`/admin/matches/${match.id}`, adminCookie));
} else {
  console.log("  admin routes not inspected — set ADMIN_EMAIL and ADMIN_PASSWORD\n");
}

let total = 0;
for (const page of pages) {
  if (page.status !== 200) {
    console.log(`SKIP  ${page.path.padEnd(28)} status ${page.status}`);
    continue;
  }
  if (page.findings.length === 0) {
    console.log(`OK    ${page.path}`);
    continue;
  }
  const hazards = page.findings.filter((f) => !f.note);
  console.log(`${hazards.length > 0 ? "HIT " : "NOTE"}  ${page.path}`);
  for (const finding of page.findings) {
    console.log(`        ${finding.note ? "·" : "✗"} ${finding.why}`);
    if (!finding.note) total++;
  }
}

console.log(
  `\n${total} hazard${total === 1 ? "" : "s"} across ${pages.length} pages at ${VIEWPORT}px` +
    ` — · lines are notes, not hazards.` +
    `\nEach hazard needs reading before it is called a defect: this cannot lay a page out.`,
);

if (total > 0) process.exitCode = 1;
