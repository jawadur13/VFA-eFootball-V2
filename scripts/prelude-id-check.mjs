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
 * for each page with a postponed state, every boundary the stored prelude
 * outlines (`$RC("B:x","S:n")`) must have n below the saved nextSegmentId.
 *
 *   npm run build && node scripts/prelude-id-check.mjs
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

let checked = 0;
const clashes = [];
for (const meta of walk(root).filter((f) => f.endsWith(".meta"))) {
  const html = meta.replace(/\.meta$/, ".html");
  if (!fs.existsSync(html)) continue;
  const { postponed } = JSON.parse(fs.readFileSync(meta, "utf8"));
  if (!postponed) continue;
  const next = Number(/\\?"nextSegmentId\\?":(\d+)/.exec(postponed)?.[1]);
  if (!Number.isFinite(next)) continue;
  checked++;
  const prelude = fs.readFileSync(html, "utf8");
  const reused = [...prelude.matchAll(/\$RC\("B:[0-9a-f]+","S:([0-9a-f]+)"\)/g)]
    .map((m) => parseInt(m[1], 16))
    .filter((id) => id >= next);
  if (reused.length) {
    clashes.push(
      `${path.relative(root, html)}: resume starts at S:${next.toString(16)}, prelude already used ${reused.map((n) => `S:${n.toString(16)}`).join(", ")}`,
    );
  }
}

if (checked === 0) {
  console.error("No partially prerendered pages found — is this a cacheComponents build?");
  process.exit(2);
}
for (const line of clashes) console.error(`✗ ${line}`);
console.log(`${checked} partially prerendered pages, ${clashes.length} with a reused Suspense id.`);
process.exit(clashes.length ? 1 : 0);
