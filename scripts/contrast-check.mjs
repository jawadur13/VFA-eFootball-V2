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
 *   node scripts/contrast-check.mjs                 the dark theme (the default)
 *   node scripts/contrast-check.mjs --theme light   the light theme
 */

import { readFileSync } from "node:fs";

// Comments come out first: several of them quote a token by name to explain
// why it holds the value it does, and a parser cannot tell prose from a
// declaration once it is looking at "--bg-raised: a line you can see".
const CSS = readFileSync(
  new URL("../src/app/globals.css", import.meta.url),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");

/**
 * Every `--token: value;` in the top-level :root blocks, with var() references
 * resolved. There is more than one: a small one sets `color-scheme` ahead of
 * the token block, and reading only the first found no tokens at all.
 */
function readTokens() {
  const raw = new Map();
  const read = (block) => {
    for (const [, name, value] of block.matchAll(/^\s*(--[\w-]+):\s*([^;\n]+);/gm)) {
      raw.set(name, value.trim());
    }
  };
  for (const [, root] of CSS.matchAll(/^:root(?:, \.keep-dark)? \{([\s\S]*?)\n\}/gm)) read(root);
  // Light: the dark tokens with the light block laid over them, as the browser does.
  if (LIGHT) {
    const blocks = [...CSS.matchAll(/^:root\[data-theme="light"\] \{([\s\S]*?)\n\}/gm)];
    if (!blocks.some(([, b]) => b.includes("--bg:"))) throw new Error('no light token block');
    for (const [, block] of blocks) read(block);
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

const LIGHT = process.argv[process.argv.indexOf("--theme") + 1] === "light";
const TOKENS = readTokens();

function rgb(value) {
  const hex = TOKENS.get(value) ?? value;
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`not a hex colour: ${value} → ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * `top` at `alpha` composited over `under` — what Tailwind's `bg-x/15` puts on
 * screen — returned as a hex colour the checks can measure.
 */
function mix(top, alpha, under) {
  const a = rgb(top);
  const b = rgb(under);
  const hex = a
    .map((channel, i) => Math.round(channel * alpha + b[i] * (1 - alpha)))
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("");
  return `#${hex}`;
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

// --info is a status colour like the others, but it only has to hold where
// a card can put it: the elevated and raised surfaces.
for (const surface of ["--bg-elev", "--bg-raised"]) {
  CHECKS.push({ what: `--info on ${surface}`, fg: "--info", bg: surface, min: 4.5 });
}

// The kit's focus indicator is the global :focus-visible outline, drawn in
// --ring, 2px wide and offset from the control — so what it is seen against
// is the surface around the control, not the control's own fill.
for (const surface of ["--bg", "--bg-elev", "--bg-raised"]) {
  CHECKS.push({
    what: `focus outline (--ring) on ${surface}`,
    fg: "--ring",
    bg: surface,
    min: 3,
  });
}

// The Select chevron is the only cue that a trigger opens a list (1.4.11).
// The trigger fills itself with --input at 30% (50% on hover) over whatever
// surface it sits on, so that blend is the background it is measured on.
// --fg-subtle held at rest but fell to 2.73 on a hovered trigger inside a
// raised card, which is why the chevron is --fg-muted.
for (const surface of SURFACES) {
  for (const alpha of [0.3, 0.5]) {
    CHECKS.push({
      what: `Select chevron --fg-muted on --input/${alpha * 100} over ${surface}`,
      fg: "--fg-muted",
      bg: mix("--input", alpha, surface),
      min: 3,
    });
  }
}

// Competition accents label a competition, so they are read as text — in a
// chip on a match card, which the visitor can also be hovering.
for (const accent of ["--comp-vpl", "--comp-vcl", "--comp-vcc", "--comp-vss"]) {
  for (const surface of SURFACES) {
    CHECKS.push({ what: `${accent} on ${surface}`, fg: accent, bg: surface, min: 4.5 });
  }
}

// Badge tints: the tone at 15% over whatever the badge sits on, with its
// --badge-*-fg label. Every surface the kit puts under a badge: the page, a
// card, a raised panel (dialog, menu, select), a striped table row
// (--bg-raised/40 over the card) and a hovered row (--bg-hover/50 over it).
// Held at 4.6, a little over AA, so rounding in a browser cannot tip it.
const BADGE_SURFACES = [
  ["--bg", "--bg"],
  ["--bg-elev", "--bg-elev"],
  ["--bg-raised", "--bg-raised"],
  ["striped row", mix("--bg-raised", 0.4, "--bg-elev")],
  ["hovered row", mix("--bg-hover", 0.5, "--bg-elev")],
];
for (const [name, tone] of [
  ["success", "--success"],
  ["warning", "--warning"],
  ["danger", "--danger"],
  ["gold", "--brand-gold"],
  ["vpl", "--comp-vpl"],
  ["vcl", "--comp-vcl"],
  ["vcc", "--comp-vcc"],
  ["vss", "--comp-vss"],
]) {
  for (const [label, surface] of BADGE_SURFACES) {
    CHECKS.push({
      what: `Badge ${name}: --badge-${name}-fg on ${tone}/15 over ${label}`,
      fg: `--badge-${name}-fg`,
      bg: mix(tone, 0.15, surface),
      min: 4.6,
    });
  }
}
// The website menus' auction status pill (src/components/web-shell/auction-link.tsx):
// gold text on gold/15 over the page, the drawer row, the panel and a hovered row.
// The live pill is solid instead (--bg on --danger, the "Badge live" pair below):
// --danger text on --danger/15 measured 4.19:1 over --bg-raised and 4.04:1 over
// --bg-hover, and --badge-danger-fg 4.48:1 over --bg-hover — a tinted live pill
// fails exactly where the menus put it.
for (const surface of ["--bg", "--bg-elev", "--bg-raised", "--bg-hover"]) {
  CHECKS.push({
    what: `Auction pill: --brand-gold on --brand-gold/15 over ${surface}`,
    fg: "--brand-gold",
    bg: mix("--brand-gold", 0.15, surface),
    min: 4.5,
  });
}
// The live badge is solid: page-colour text on the danger fill.
CHECKS.push({ what: "Badge live: --bg on --danger", fg: "--bg", bg: "--danger", min: 4.5 });

// FormGuide pills are solid: page-colour letters on the result fill, so the
// letter is measured on the fill whatever row it sits in.
for (const tone of ["--success", "--warning", "--danger"]) {
  CHECKS.push({ what: `FormGuide pill: --bg on ${tone}`, fg: "--bg", bg: tone, min: 4.5 });
}
// The latest result's ring (--fg at 70%) is a UI cue (1.4.11), so it has to
// stand off every row a form strip appears in: card, raised panel, a standings
// row, and the striped and hovered composites.
const ROW_SURFACES = [
  ["--bg-elev", "--bg-elev"],
  ["--bg-raised", "--bg-raised"],
  ["--table-row", "--table-row"],
  ["--table-row-hover", "--table-row-hover"],
  ["striped row", mix("--bg-raised", 0.4, "--bg-elev")],
  ["hovered row", mix("--bg-hover", 0.5, "--bg-elev")],
];
for (const [label, surface] of ROW_SURFACES) {
  CHECKS.push({
    what: `FormGuide latest ring --fg/70 over ${label}`,
    fg: mix("--fg", 0.7, surface),
    bg: surface,
    min: 3,
  });
}

// The partner's mark (Cashly). The gold "C" is what identifies it, so it is
// held to 1.4.11's 3:1 against the navy tile it is drawn on and against every
// surface the mark is placed on (the tile's own edge is close to the navy
// surfaces by design; the arc is the figure). The coin sits on the tile.
for (const tile of ["--cashly-navy-from", "--cashly-navy-to"]) {
  CHECKS.push({ what: `Cashly arc --cashly-gold on tile ${tile}`, fg: "--cashly-gold", bg: tile, min: 3 });
  CHECKS.push({ what: `Cashly coin --cashly-coin on tile ${tile}`, fg: "--cashly-coin", bg: tile, min: 3 });
}
for (const surface of SURFACES) {
  // On a light page the navy tile is the figure, so its edge is what must
  // stand off the surface, not the gold arc inside it.
  CHECKS.push(
    LIGHT
      ? { what: `Cashly tile --cashly-navy-to against ${surface}`, fg: "--cashly-navy-to", bg: surface, min: 3 }
      : { what: `Cashly arc --cashly-gold against ${surface}`, fg: "--cashly-gold", bg: surface, min: 3 },
  );
}
// Partner text: the brand name in --fg, the label in --fg-subtle and the
// lines in --fg-muted are already measured on every surface above. The live
// strip puts the partner phase on the strip's tints:
for (const [name, tone, alpha] of [
  ["soon", "--brand-gold", 0.1],
  ["live", "--danger", 0.1],
]) {
  for (const text of ["--fg", "--fg-muted"]) {
    CHECKS.push({
      what: `Live strip ${name}: ${text} on ${tone}/${alpha * 100} over --bg`,
      fg: text,
      bg: mix(tone, alpha, "--bg"),
      min: 4.5,
    });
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
  `\n${LIGHT ? "LIGHT" : "DARK"} · ${rows.length - failed}/${rows.length} pairs meet WCAG 2.2 · ` +
    `1.4.3 text 4.5:1, 1.4.11 boundaries 3:1`,
);

if (failed > 0) process.exit(1);
