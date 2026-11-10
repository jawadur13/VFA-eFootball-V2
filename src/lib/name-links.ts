import type { Block, Inline } from "@/lib/markdown";

/**
 * Turn player and club names in an article into links.
 *
 * Pure and synchronous, and it works on the parsed markdown tree rather than on
 * text, so it cannot break markup and cannot reach inside a link or a heading.
 * It runs on the server while the article renders, so the links are in the
 * static HTML and no name list is shipped to the browser.
 *
 * Rules, all deliberate:
 * - Exact, case-sensitive names. "will" is not the player Will.
 * - Whole words only: a name must not touch a letter, mark or digit on either
 *   side, so "Messi" is not found in "Messiah" and a Bangla name is not found
 *   inside a longer Bangla word.
 * - Longest name wins at a position ("Real Madrid" beats "Real").
 * - Only the first occurrence of each name in the article is linked.
 * - A name that points at two different pages is ambiguous and is not linked,
 *   and names under 3 characters are too short to trust.
 */

export type NameEntry = {
  name: string;
  href: string;
  kind: "player" | "club";
};

export type NameHit = { start: number; end: number; entry: NameEntry };

const MIN_NAME_LENGTH = 3;

const wordChar = /[\p{L}\p{M}\p{N}_]/u;
const isWordChar = (ch: string | undefined) => ch !== undefined && wordChar.test(ch);

/** Entries safe to match: trimmed, long enough, unambiguous, longest first. */
function usable(entries: readonly NameEntry[]): NameEntry[] {
  const byName = new Map<string, NameEntry | null>();
  for (const raw of entries) {
    const name = raw.name.trim().replace(/\s+/g, " ");
    if (name.length < MIN_NAME_LENGTH) continue;
    const seen = byName.get(name);
    if (seen === undefined) byName.set(name, { ...raw, name });
    else if (seen !== null && seen.href !== raw.href) byName.set(name, null);
  }
  return [...byName.values()]
    .filter((e): e is NameEntry => e !== null)
    .sort((a, b) => b.name.length - a.name.length || a.name.localeCompare(b.name));
}

/** Entries bucketed by first character, longest first inside each bucket. */
function indexOf(entries: readonly NameEntry[]): Map<string, NameEntry[]> {
  const index = new Map<string, NameEntry[]>();
  for (const entry of usable(entries)) {
    const key = entry.name[0];
    const list = index.get(key);
    if (list) list.push(entry);
    else index.set(key, [entry]);
  }
  return index;
}

/**
 * Text with each run of whitespace collapsed to one space, and for every
 * character of it the offset in the original. Matching happens on the
 * collapsed text so "Real  Madrid" or a name broken across a newline still
 * matches; the original text is what gets sliced, so nothing rendered changes.
 */
function collapse(text: string): { norm: string; at: number[]; end: number[] } {
  let norm = "";
  const at: number[] = [];
  const end: number[] = [];
  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i])) {
      let j = i;
      while (j + 1 < text.length && /\s/.test(text[j + 1])) j++;
      norm += " ";
      at.push(i);
      end.push(j + 1);
      i = j;
    } else {
      norm += text[i];
      at.push(i);
      end.push(i + 1);
    }
  }
  return { norm, at, end };
}

function scanWith(text: string, index: Map<string, NameEntry[]>): NameHit[] {
  const { norm, at, end } = collapse(text);
  const hits: NameHit[] = [];
  let i = 0;
  while (i < norm.length) {
    const candidates = index.get(norm[i]);
    if (candidates && !isWordChar(norm[i - 1])) {
      const found = candidates.find(
        (entry) => norm.startsWith(entry.name, i) && !isWordChar(norm[i + entry.name.length]),
      );
      if (found) {
        const last = i + found.name.length - 1;
        hits.push({ start: at[i], end: end[last], entry: found });
        i = last + 1;
        continue;
      }
    }
    i += 1;
  }
  return hits;
}

/** Every non-overlapping name in `text`, left to right. */
export function scanNames(text: string, entries: readonly NameEntry[]): NameHit[] {
  return scanWith(text, indexOf(entries));
}

export type LinkedArticle = {
  blocks: Block[];
  /** Distinct clubs named anywhere in the body, links and headings included. */
  clubs: NameEntry[];
};

export function linkNames(blocks: Block[], entries: readonly NameEntry[]): LinkedArticle {
  const index = indexOf(entries);
  if (index.size === 0) return { blocks, clubs: [] };

  const used = new Set<string>();
  const clubs = new Map<string, NameEntry>();

  /** `linkable` is false inside links and headings: seen, never linked. */
  function inlines(nodes: Inline[], linkable: boolean): Inline[] {
    let changed = false;
    const out: Inline[] = [];
    for (const node of nodes) {
      if (node.type === "text") {
        const hits = scanWith(node.value, index);
        for (const hit of hits) {
          if (hit.entry.kind === "club") clubs.set(hit.entry.href, hit.entry);
        }
        const first: NameHit[] = [];
        if (linkable) {
          for (const hit of hits) {
            if (used.has(hit.entry.name)) continue;
            used.add(hit.entry.name);
            first.push(hit);
          }
        }
        if (first.length === 0) {
          out.push(node);
          continue;
        }
        changed = true;
        let cursor = 0;
        for (const hit of first) {
          if (hit.start > cursor) {
            out.push({ type: "text", value: node.value.slice(cursor, hit.start) });
          }
          out.push({
            type: "link",
            href: hit.entry.href,
            children: [{ type: "text", value: node.value.slice(hit.start, hit.end) }],
          });
          cursor = hit.end;
        }
        if (cursor < node.value.length) {
          out.push({ type: "text", value: node.value.slice(cursor) });
        }
      } else {
        const children = inlines(node.children, node.type === "link" ? false : linkable);
        if (children !== node.children) {
          changed = true;
          out.push({ ...node, children });
        } else out.push(node);
      }
    }
    return changed ? out : nodes;
  }

  const next = blocks.map((block): Block => {
    switch (block.type) {
      case "paragraph":
      case "quote": {
        const children = inlines(block.children, true);
        return children === block.children ? block : { ...block, children };
      }
      case "heading": {
        inlines(block.children, false);
        return block;
      }
      case "list": {
        let changed = false;
        const items = block.items.map((item) => {
          const linked = inlines(item, true);
          if (linked !== item) changed = true;
          return linked;
        });
        return changed ? { ...block, items } : block;
      }
      case "table": {
        let changed = false;
        // Column headers name a column, not a person.
        for (const cell of block.header) inlines(cell, false);
        const rows = block.rows.map((row) =>
          row.map((cell) => {
            const linked = inlines(cell, true);
            if (linked !== cell) changed = true;
            return linked;
          }),
        );
        return changed ? { ...block, rows } : block;
      }
      case "image":
        return block;
    }
  });

  return { blocks: next, clubs: [...clubs.values()] };
}

/**
 * The club an article is about, for its season card.
 *
 * A headline names its subject: if it names exactly one club, that is the one.
 * If it names none, the body decides, but only when it names exactly one.
 * Anything else (two clubs in the headline, or several in the body with none
 * in the headline) is a match report or a round-up, not a club story: no card.
 */
export function pickArticleClub(
  title: string,
  bodyClubs: readonly NameEntry[],
  names: readonly NameEntry[],
): NameEntry | null {
  const distinct = (list: readonly NameEntry[]) =>
    [...new Map(list.map((e) => [e.href, e])).values()];
  const inTitle = distinct(
    scanNames(title, names)
      .map((h) => h.entry)
      .filter((e) => e.kind === "club"),
  );
  if (inTitle.length === 1) return inTitle[0];
  if (inTitle.length > 1) return null;
  const inBody = distinct(bodyClubs.filter((e) => e.kind === "club"));
  return inBody.length === 1 ? inBody[0] : null;
}
