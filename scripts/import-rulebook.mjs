/**
 * Import a rulebook written as markdown into the rule_nodes tree.
 *
 *   node scripts/import-rulebook.mjs "docs/references/VFA - eFootball Rulebook.md"
 *   node scripts/import-rulebook.mjs "…file.md" --replace            (writes a draft)
 *   node scripts/import-rulebook.mjs "…file.md" --replace --publish  (and makes it live)
 *
 * Without --replace it **only prints** the tree it would create, so the parse
 * can be read before anything is written. --replace leaves the result as a
 * draft that only admins can see; --publish also puts it on /rules.
 *
 * The numbering is done by the app's own `buildRulebook`, not a copy of it, so
 * the preview is exactly what /rules will render. The script then checks every
 * number it derived against the number the source document used — a rulebook
 * whose cross-references ("as per 13.4") stop matching is worse than no import.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";
import { buildRulebook, flattenRulebook, MAX_DEPTH } from "../src/lib/rulebook.ts";

const file = process.argv[2];
const write = process.argv.includes("--replace");
const publish = process.argv.includes("--publish");
if (!file) {
  console.error('Usage: node scripts/import-rulebook.mjs "path/to/rulebook.md" [--replace]');
  process.exit(1);
}

/**
 * The whole source document is wrapped in bold — an export artifact, not
 * emphasis. Strip it where it covers the entire run, keep it where it does not.
 */
function unbold(text) {
  let out = text.trim();
  while (/^\*\*[\s\S]*\*\*$/.test(out) && out.slice(2, -2).indexOf("**") === -1) {
    out = out.slice(2, -2).trim();
  }
  return out;
}

/** Escapes the source used for its own reasons but our renderer would eat. */
function clean(text) {
  return unbold(text).replace(/\\([=|_*])/g, "$1").trim();
}

/** "SECTION 4: TOURNAMENT STRUCTURE" → "Tournament Structure". */
function titleCase(text) {
  if (text !== text.toUpperCase()) return text;
  return text
    .toLowerCase()
    .replace(/(^|[\s(/-])([a-z])/g, (_, before, letter) => before + letter.toUpperCase())
    .replace(/\b(Vfa|Vpl|Vcl|Vcc|Vss)\b/g, (m) => m.toUpperCase());
}

/**
 * Split a heading into the number it declares and the words after it, because
 * numbers are derived and must never be stored.
 */
function splitHeading(raw) {
  const text = clean(raw);
  const section = /^SECTION\s+(\d+)\s*[:.]?\s*(.*)$/i.exec(text);
  if (section) return { number: section[1], title: titleCase(section[2].trim()) };
  const numbered = /^(\d+(?:\.\d+)*)\s+(.*)$/.exec(text);
  if (numbered) return { number: numbered[1], title: titleCase(numbered[2].trim()) };
  return { number: null, title: titleCase(text) };
}

const lines = readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n");

const nodes = [];
const warnings = [];
/** The most recent node at each depth, so a child knows its parent. */
const openAt = [null, null, null, null];
/** The heading whose section we are currently inside. */
let openHeading = null;
/** Markdown level (1 for "#") of each open heading, to find its enclosing one. */
const headingLevel = new Map();

function add({ depth, heading, body, style, sourceNumber }) {
  if (depth > MAX_DEPTH) {
    warnings.push(
      `Too deep (level ${depth + 1}), flattened to level ${MAX_DEPTH + 1}: ${heading ?? body?.slice(0, 60)}`,
    );
    depth = MAX_DEPTH;
  }
  const parent = depth === 0 ? null : openAt[depth - 1];
  if (depth > 0 && !parent) {
    warnings.push(`No parent for: ${heading ?? body?.slice(0, 60)} — placed at top level`);
    depth = 0;
  }

  const node = {
    id: `n${nodes.length + 1}`,
    parentNode: depth === 0 ? null : openAt[depth - 1],
    parentId: depth === 0 ? null : openAt[depth - 1].id,
    position: nodes.filter((n) => n.parentId === (depth === 0 ? null : openAt[depth - 1].id))
      .length,
    depth,
    style,
    heading: heading ?? null,
    body: body ?? "",
    sourceNumber: sourceNumber ?? null,
  };
  nodes.push(node);
  openAt[depth] = node;
  for (let deeper = depth + 1; deeper <= MAX_DEPTH; deeper += 1) openAt[deeper] = null;
  return node;
}

/**
 * Where loose text belongs: inside the section heading it follows.
 *
 * Not "one deeper than the last node added" — that would push each successive
 * paragraph of a subsection a level further down, and leave a closing remark
 * nested under the numbered point it actually follows.
 */
function proseDepth() {
  return openHeading ? Math.min(openHeading.depth + 1, MAX_DEPTH) : 0;
}

let started = false;
let table = [];

function flushTable() {
  if (table.length === 0) return;
  // The renderer has no table support (rulebook points are inline-only), so a
  // table becomes one plain line per row rather than a wall of pipes.
  const rows = table
    .filter((row) => !/^\|[\s|:-]+\|$/.test(row))
    .map((row) =>
      row
        .split("|")
        .slice(1, -1)
        .map((cell) => clean(cell))
        .filter(Boolean)
        .join(" — "),
    )
    .filter(Boolean);

  const [header, ...body] = rows;
  warnings.push(
    `Table converted to ${body.length} plain lines (the rulebook renders inline text only): ${header}`,
  );
  for (const row of body) add({ depth: proseDepth(), body: row, style: "plain" });
  table = [];
}

for (let i = 0; i < lines.length; i += 1) {
  const line = lines[i];
  const trimmed = line.trim();

  // Everything before the first section is the cover page and the contents,
  // which the site generates for itself.
  if (!started) {
    if (/^#\s+\*\*SECTION\s+1/i.test(trimmed)) started = true;
    else continue;
  }

  if (trimmed.startsWith("|")) {
    table.push(trimmed);
    continue;
  }
  flushTable();

  if (trimmed === "" || trimmed === "---") continue;

  const heading = /^(#{1,4})\s+(.*)$/.exec(trimmed);
  if (heading) {
    const { number, title } = splitHeading(heading[2]);
    // Prefer the number the document declares over the heading level: this
    // file marks 4.2 and 4.3 with "#" though they sit under Section 4. An
    // unnumbered heading — the definitions in Section 3, "League Points"
    // under 4.2 — sits inside whichever section is open, since the heading
    // level alone would look for a parent that does not exist.
    const level = heading[1].length;

    // An unnumbered heading — the definitions in Section 3, "League Points"
    // under 4.2 — belongs to the nearest heading ABOVE its own markdown level.
    // Nesting it under whatever heading came last would make each successive
    // "###" a child of the one before it rather than its sibling.
    let depth;
    if (number) {
      depth = number.split(".").length - 1;
    } else {
      let enclosing = openHeading;
      while (enclosing && (headingLevel.get(enclosing) ?? 1) >= level) {
        enclosing = enclosing.parentNode ?? null;
      }
      depth = enclosing ? Math.min(enclosing.depth + 1, MAX_DEPTH) : 0;
    }

    const node = add({
      depth,
      heading: title,
      style: number ? "numbered" : "plain",
      sourceNumber: number,
    });
    headingLevel.set(node, level);
    openHeading = node;
    continue;
  }

  // "**1.3.1** **Promote fair and competitive gameplay.**"
  const point = /^\*\*(\d+(?:\.\d+)+)\*\*\s*(.*)$/.exec(trimmed);
  if (point) {
    const depth = point[1].split(".").length - 1;
    add({
      depth,
      body: clean(point[2]).replace(/\s{2,}$/, ""),
      style: "numbered",
      sourceNumber: point[1],
    });
    continue;
  }

  // "1. **Total Points**" — a list inside prose, not a run of clauses. Marking
  // it numbered would consume clause numbers: the ranking list under 4.2 would
  // claim 4.2.1–4.2.5, which the real clauses already own.
  const listItem = /^\d+\.\s+(.*)$/.exec(trimmed);
  if (listItem) {
    add({ depth: proseDepth(), body: clean(listItem[1]), style: "bullet" });
    continue;
  }

  const bullet = /^[*-]\s+(.*)$/.exec(trimmed);
  if (bullet) {
    add({ depth: proseDepth(), body: clean(bullet[1]), style: "bullet" });
    continue;
  }

  // Ordinary prose. It fills the open node's body if that is still empty,
  // otherwise it becomes an unnumbered child — which is what keeps the
  // numbered points either side of it from shifting.
  const text = clean(trimmed);
  if (!text) continue;

  // Every paragraph under a heading becomes an unnumbered child. Folding the
  // first one into the heading itself would make it look different from the
  // paragraphs beside it — see "League Points", where Win/Draw/Loss are three
  // lines of one list.
  add({ depth: proseDepth(), body: text, style: "plain" });
}
flushTable();

// --- what the site would render ---------------------------------------------
// The parser hangs two extra fields on each node for its own bookkeeping;
// the tree builder should see only what the database stores.
const tree = buildRulebook(
  nodes.map((node) => ({
    id: node.id,
    parentId: node.parentId,
    position: node.position,
    depth: node.depth,
    style: node.style,
    heading: node.heading,
    body: node.body,
  })),
);
const flat = flattenRulebook(tree);
const bySource = new Map(nodes.map((n) => [n.id, n.sourceNumber]));

console.log(`\nParsed ${nodes.length} rule points from ${file}\n`);
for (const node of flat) {
  const label = node.heading ?? node.body;
  const marker = node.number ?? (node.style === "bullet" ? "•" : "¶");
  console.log(
    `${"  ".repeat(node.depth)}${marker.padEnd(9)} ${label.slice(0, 84)}${label.length > 84 ? "…" : ""}`,
  );
}

// --- does the derived numbering still match the source? ----------------------
const mismatches = flat
  .map((node) => ({ node, source: bySource.get(node.id) }))
  .filter(({ node, source }) => source && source !== node.number);

const derived = new Map();
for (const node of flat) {
  if (!node.number) continue;
  derived.set(node.number, (derived.get(node.number) ?? 0) + 1);
}
const duplicates = [...derived].filter(([, count]) => count > 1);

console.log("\n--- Check ---");
console.log(`Points:            ${nodes.length}`);
console.log(`Deepest level:     ${Math.max(...nodes.map((n) => n.depth)) + 1} of ${MAX_DEPTH + 1}`);
console.log(`Numbered by source: ${nodes.filter((n) => n.sourceNumber).length}`);
console.log(
  mismatches.length === 0
    ? "Numbering:         every derived number matches the source document"
    : `Numbering:         ${mismatches.length} MISMATCH(ES) — cross-references would break`,
);
for (const { node, source } of mismatches.slice(0, 25)) {
  console.log(`  source ${source} → derived ${node.number}  ${(node.heading ?? node.body).slice(0, 60)}`);
}

console.log(
  duplicates.length === 0
    ? "Duplicates:        no two points derive the same number"
    : `Duplicates:        ${duplicates.length} number(s) claimed twice`,
);
for (const [number, count] of duplicates.slice(0, 15)) {
  console.log(`  ${number} claimed by ${count} points`);
}

if (warnings.length > 0) {
  console.log(`\n--- Notes (${warnings.length}) ---`);
  for (const warning of warnings) console.log(`  ${warning}`);
}

if (!write) {
  console.log("\nNothing was written. Re-run with --replace to import.\n");
  process.exit(mismatches.length === 0 && duplicates.length === 0 ? 0 : 1);
}

// --- write -------------------------------------------------------------------
loadEnv();
assertSafeTarget({ optIn: ["--replace"] });
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const service = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { count: existing } = await service
  .from("rule_nodes")
  .select("id", { count: "exact", head: true });
console.log(`\nReplacing ${existing ?? 0} existing rule points…`);

// Top-level deletes cascade, so the whole tree goes in one pass.
const { error: clearError } = await service
  .from("rule_nodes")
  .delete()
  .is("parent_id", null);
if (clearError) throw clearError;

// Parents before children, so parent_id always resolves and the depth guard
// can read the parent it is checking against.
const realId = new Map();
for (const node of nodes) {
  const { data, error } = await service
    .from("rule_nodes")
    .insert({
      parent_id: node.parentId ? realId.get(node.parentId) : null,
      position: node.position,
      depth: node.depth,
      style: node.style,
      heading: node.heading,
      body: node.body,
    })
    .select("id")
    .single();
  if (error) throw new Error(`${node.heading ?? node.body.slice(0, 40)}: ${error.message}`);
  realId.set(node.id, data.id);
}

console.log(`Imported ${nodes.length} rule points as a draft.`);

if (!publish) {
  console.log("Nothing is public yet — open /admin/rules, check it, then Publish.\n");
  process.exit(0);
}

// Publishing is one row holding the whole document, exactly as the publish
// action writes it: the flat node list, so feeding it back through
// buildRulebook numbers identically to the draft it came from.
const { data: stored, error: readError } = await service
  .from("rule_nodes")
  .select("id, parent_id, position, depth, style, heading, body");
if (readError) throw readError;

const { error: publishError } = await service.from("rule_publications").insert({
  content: {
    version: 1,
    nodes: stored.map((row) => ({
      id: row.id,
      parentId: row.parent_id,
      position: row.position,
      depth: row.depth,
      style: row.style,
      heading: row.heading,
      body: row.body,
    })),
  },
});
if (publishError) throw publishError;

console.log(`Published ${stored.length} rule points — /rules now serves them.`);
console.log(
  "In a production build the /rules cache is tagged and expires on a publish\n" +
    "made through the admin panel; this wrote to the database directly, so a\n" +
    "running production server may serve the previous version until that tag\n" +
    "lapses. In dev it is immediate.\n",
);
