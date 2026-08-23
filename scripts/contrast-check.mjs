#!/usr/bin/env node
/**
 * Measures the colour pairs the design actually puts on screen.
 *
 * The redesign moved the surface ramp, and every text colour is only legible
 * relative to what sits behind it — so a token that passed on the old --bg-elev
 * can fail on the new --bg-raised without anything about the text changing.
 * The ratios quoted in globals.css and docs/design.md come from here, which is
 * the point: a comment claiming 4.7:1 is worth nothing if nobody can re-run it.
 *
 * WCAG 2.2:
 *   1.4.3  text                       4.5:1  (3:1 if >= 24px, or >= 18.66px bold)
 *   1.4.11 UI component boundaries    3:1
 *
 *   node scripts/contrast-check.mjs
 */

import { readFileSync } from "node:fs";

// Comments come out first: several of them quote a token by name to explain
// why it holds the value it does, and a parser cannot tell prose from a
// declaration once it is looking at "--bg-raised: a line you can see".
const CSS = readFileSync(
  new URL("../src/app/globals.css", import.meta.url),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");

/** Every `--token: value;` in the :root block, with var() references resolved. */
function readTokens() {
  const root = CSS.slice(CSS.indexOf(":root {"), CSS.indexOf("\n}", CSS.indexOf(":root {")));
  const raw = new Map();
  for (const [, name, value] of root.matchAll(/^\s*(--[\w-]+):\s*([^;\n]+);/gm)) {
    raw.set(name, value.trim());
  }
  // A token may point at another token, sometimes more than one step deep.
  const resolve = (value, seen = new Set()) => {
    const match = /^var\((--[\w-]+)\)$/.exec(value);
    if (!match) return value;
    if (seen.has(match[1])) throw new Error(`circular token: ${match[1]}`);
    seen.add(match[1]);
    return resolve(raw.get(match[1]) ?? value, seen);
  };
  const out = new Map();
  for (const [name, value] of raw) out.set(name, resolve(value));
  return out;
}

const TOKENS = readTokens();

function rgb(value) {
  const hex = TOKENS.get(value) ?? value;
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`not a hex colour: ${value} → ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** WCAG relative luminance. */
function luminance(colour) {
  const [r, g, b] = rgb(colour).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/**
 * What has to hold. Each surface lists what the app puts on top of it, which
 * is why --fg-subtle is checked against --bg-raised: it is used inside cards,
 * and the worst surface it can land on is the one that decides its value.
 */
const SURFACES = ["--bg", "--bg-elev", "--bg-raised", "--bg-hover"];

const CHECKS = [];

for (const surface of SURFACES) {
  for (const text of ["--fg", "--fg-body", "--fg-muted", "--fg-subtle"]) {
    CHECKS.push({ what: `${text} on ${surface}`, fg: text, bg: surface, min: 4.5 });
  }
  // Links and semantic text carry meaning by colour, so they are held to the
  // same 4.5 as prose rather than treated as decoration.
  for (const text of ["--brand-accent-blue", "--success", "--danger", "--warning"]) {
    CHECKS.push({ what: `${text} on ${surface}`, fg: text, bg: surface, min: 4.5 });
  }
  // 1.4.11: a field's edge is how you know where the field is.
  CHECKS.push({
    what: `--input boundary on ${surface}`,
    fg: "--input",
    bg: surface,
    min: 3,
  });
  // The focus ring has to be findable on every surface it can appear over.
  CHECKS.push({ what: `--ring on ${surface}`, fg: "--ring", bg: surface, min: 3 });
}

// Filled controls: the label sits on the fill, not on the page.
CHECKS.push(
  {
    what: "--primary-foreground on --primary (default button)",
    fg: "--primary-foreground",
    bg: "--primary",
    min: 4.5,
  },
  {
    what: "--secondary-foreground on --secondary",
    fg: "--secondary-foreground",
    bg: "--secondary",
    min: 4.5,
  },
  {
    what: "--destructive-foreground on --destructive",
    fg: "--destructive-foreground",
    bg: "--destructive",
    min: 4.5,
  },
  {
    what: "--sidebar-foreground on --sidebar",
    fg: "--sidebar-foreground",
    bg: "--sidebar",
    min: 4.5,
  },
  {
    what: "--fg-body on --table-header",
    fg: "--fg-body",
    bg: "--table-header",
    min: 4.5,
  },
  { what: "--fg-body on --table-row", fg: "--fg-body", bg: "--table-row", min: 4.5 },
  {
    what: "--fg-body on --table-row-hover",
    fg: "--fg-body",
    bg: "--table-row-hover",
    min: 4.5,
  },
);

// Competition accents label a competition, so they are read as text — in a
// chip on a match card, which the visitor can also be hovering.
for (const accent of ["--comp-vpl", "--comp-vcl", "--comp-vcc", "--comp-vss"]) {
  for (const surface of SURFACES) {
    CHECKS.push({ what: `${accent} on ${surface}`, fg: accent, bg: surface, min: 4.5 });
  }
}

let failed = 0;
const rows = [];
for (const check of CHECKS) {
  const value = ratio(check.fg, check.bg);
  const ok = value >= check.min;
  if (!ok) failed++;
  rows.push({ ...check, value, ok });
}

const width = Math.max(...rows.map((r) => r.what.length));
for (const row of rows) {
  const mark = row.ok ? "PASS" : "FAIL";
  console.log(
    `${mark}  ${row.what.padEnd(width)}  ${row.value.toFixed(2)}:1  (needs ${row.min})`,
  );
}

console.log(
  `\n${rows.length - failed}/${rows.length} pairs meet WCAG 2.2 · ` +
    `1.4.3 text 4.5:1, 1.4.11 boundaries 3:1`,
);

if (failed > 0) process.exit(1);
