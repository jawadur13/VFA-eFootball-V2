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

import { loadEnv, requireEnv } from "./lib/env.mjs";
import { BASE, assertOurApp } from "./lib/base-url.mjs";
import { signInCookie } from "./lib/session.mjs";
import {
  ADMIN_ROUTES,
  PUBLIC_ROUTES,
  discoverAdmin,
  discoverPublic,
} from "./lib/routes.mjs";

loadEnv();

const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
);

/**
 * Widths the static rules are evaluated at. Only the ones narrower than the
 * widest hazard matter, but the full list keeps this in step with
 * mobile-check.mjs.
 */
const VIEWPORTS = [320, 375, 414, 768, 1024, 1280, 1440, 1920, 2560];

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
    test(token, VIEWPORT) {
      const m = /^grid-cols-(\d+)$/.exec(token);
      if (!m || Number(m[1]) < 2) return null;
      const columns = Number(m[1]);
      const each = Math.round((VIEWPORT - 32 - (columns - 1) * 16) / columns);
      if (each > 160) return null;
      return {
        note: columns === 2,
        text: `${token} at every width — ${columns} columns of about ${each}px on a ${VIEWPORT}px screen`,
      };
    },
  },
  {
    name: "width wider than the viewport",
    clippable: true,
    test(token, VIEWPORT) {
      const m = /^(min-w|w)-\[(\d+)px\]$/.exec(token);
      if (!m || Number(m[2]) <= VIEWPORT) return null;
      return `${token} is wider than ${VIEWPORT}px — fine only inside something that scrolls`;
    },
  },
  {
    name: "width in rem wider than the viewport",
    clippable: true,
    test(token, VIEWPORT) {
      const m = /^(min-w|w)-\[(\d+(?:\.\d+)?)rem\]$/.exec(token);
      if (!m || Number(m[2]) * 16 <= VIEWPORT) return null;
      return `${token} is ${Number(m[2]) * 16}px — fine only inside something that scrolls`;
    },
  },
  {
    name: "fixed flex-basis on a row",
    clippable: true,
    test(token, VIEWPORT) {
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
  const lists = classLists(html);

  for (const viewport of VIEWPORTS) {
    for (const { value, scrolls } of lists) {
      for (const token of value.split(/\s+/)) {
        if (!token || BREAKPOINT.test(token)) continue;
        for (const rule of RULES) {
          if (rule.clippable && scrolls) continue;
          const result = rule.test(token, viewport);
          if (!result) continue;
          const why = typeof result === "string" ? result : result.text;
          const note = typeof result === "string" ? false : result.note;
          const key = `${rule.name}|${token}`;
          if (!seen.has(key)) {
            seen.add(key);
            findings.push({ rule: rule.name, why: `${why} [from ${viewport}px]`, note });
          }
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

const adminCookie = await signInCookie({
  url: NEXT_PUBLIC_SUPABASE_URL,
  key: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});

const routes = [...PUBLIC_ROUTES, ...(await discoverPublic(BASE))];
const pages = [];
for (const path of routes) pages.push(await inspect(path));

if (adminCookie) {
  for (const path of [...ADMIN_ROUTES, ...(await discoverAdmin(BASE, adminCookie))]) {
    pages.push(await inspect(path, adminCookie));
  }
} else {
  console.log("  admin and dashboard routes skipped — set ADMIN_EMAIL and ADMIN_PASSWORD\n");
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
  `\n${total} hazard${total === 1 ? "" : "s"} across ${pages.length} pages at ${VIEWPORTS.join("/")}px` +
    ` — · lines are notes, not hazards.` +
    `\nEach hazard needs reading before it is called a defect: this cannot lay a page out.`,
);

if (total > 0) process.exitCode = 1;
