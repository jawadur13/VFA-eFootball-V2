#!/usr/bin/env node
/**
 * Proves no prerendered page hands the same Suspense id out twice.
 *
 * A partially prerendered page is two streams glued together: the static
 * prelude written at build time, and the dynamic part resumed per request.
 * React numbers the segments in both (`<div hidden id="S:3">`), and the resume
 * starts counting from the `nextSegmentId` saved in the postponed state.
 *
 * The React bundled with Next 16.2 saved that number *before* writing the
 * prelude. Writing it can still use up ids — a finished boundary bigger than
 * React's progressive chunk is sent out of line, with a fresh `S:n` — so the
 * resume handed the same ids out again. In the browser, the resumed
 * `$RS("S:3", …)` then grabbed the prelude's `S:3` instead of its own and moved
 * the page's content into the wrong place. Whether that happened depended on
 * timing, so /teams sometimes rendered and sometimes left `<main>` empty.
 * Fixed upstream; it shipped with Next 16.3.0.
 *
 * This reads the build output, so it is exact and needs no server:
 * for each page with a postponed state, every segment the stored prelude
 * outlines must have an id below the saved nextSegmentId. Outlined segments
 * are read two ways — the `<div hidden id="S:n">` that carries them and the
 * `$RC("B:x","S:n")` that reveals them — so a change to one of the two formats
 * cannot hide a clash on its own.
 *
 * It also refuses to pass vacuously. If no prelude in the build outlines a
 * single segment, or a postponed state has no nextSegmentId to compare with,
 * the format has changed and this check no longer knows what it is reading:
 * exit 2, not 0. (Today nearly every public page outlines at least one.)
 *
 * Read-only: it opens build files and writes nothing.
 *
 *   npm run build && node scripts/prelude-id-check.mjs
 *
 * Exit codes: 0 clean, 1 a reused id, 2 cannot check (no build, or unknown format).
 */

import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? ".next/server/app");
if (!fs.existsSync(root)) {
  console.error(`No build output at ${root}. Run \`npm run build\` first.`);
  process.exit(2);
}

const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

const ids = (text, re) => [...text.matchAll(re)].map((m) => parseInt(m[1], 16));

let checked = 0;
let outlining = 0;
const clashes = [];
const unreadable = [];
for (const meta of walk(root).filter((f) => f.endsWith(".meta"))) {
  const html = meta.replace(/\.meta$/, ".html");
  if (!fs.existsSync(html)) continue;
  const { postponed } = JSON.parse(fs.readFileSync(meta, "utf8"));
  if (!postponed) continue;
  const page = path.relative(root, html);
  const next = Number(/\\?"nextSegmentId\\?":(\d+)/.exec(postponed)?.[1]);
  if (!Number.isFinite(next)) {
    unreadable.push(page);
    continue;
  }
  checked++;
  const prelude = fs.readFileSync(html, "utf8");
  const outlined = new Set([
    ...ids(prelude, /id="S:([0-9a-f]+)"/g),
    ...ids(prelude, /\$RC\("B:[0-9a-f]+","S:([0-9a-f]+)"\)/g),
  ]);
  if (outlined.size) outlining++;
  const reused = [...outlined].filter((id) => id >= next).sort((a, b) => a - b);
  if (reused.length) {
    clashes.push(
      `${page}: resume starts at S:${next.toString(16)}, prelude already used ${reused.map((n) => `S:${n.toString(16)}`).join(", ")}`,
    );
  }
}

for (const page of unreadable) console.error(`? ${page}: postponed state has no nextSegmentId`);
if (unreadable.length) {
  console.error("The postponed-state format has changed; this check cannot tell whether ids are reused.");
  process.exit(2);
}
if (checked === 0) {
  console.error("No partially prerendered pages found — is this a cacheComponents build?");
  process.exit(2);
}
if (outlining === 0) {
  console.error(
    `None of ${checked} preludes outlines a segment. React's markup has probably changed, and a pass here would mean nothing.`,
  );
  process.exit(2);
}
for (const line of clashes) console.error(`✗ ${line}`);
console.log(
  `${checked} partially prerendered pages (${outlining} outline a segment), ${clashes.length} with a reused Suspense id.`,
);
process.exit(clashes.length ? 1 : 0);
