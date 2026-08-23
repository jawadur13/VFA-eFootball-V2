/**
 * The rulebook tree and its numbering (spec 08 §3).
 *
 * Numbers are **never stored**. They are derived from position and depth every
 * time the tree is read, so reordering a section renumbers everything below it
 * for free and no row can ever hold a stale "3.3.1".
 *
 * The whole computation is pure and lives here rather than in a recursive SQL
 * CTE, because this is the part that has to be provably right — see
 * `rulebook.test.ts`.
 */

export type RuleStyle = "numbered" | "bullet" | "plain";

export type RuleNode = {
  id: string;
  parentId: string | null;
  position: number;
  depth: number;
  style: RuleStyle;
  heading: string | null;
  body: string;
};

export type NumberedNode = RuleNode & {
  /** "3.3.1" — null for bullet and plain nodes, which carry no number. */
  number: string | null;
  /** "3-3-1" — the deep-link target, so a rule can be cited in a dispute. */
  anchor: string;
  children: NumberedNode[];
};

/** Four numeric segments: 1, 1.2, 1.2.3, 1.2.3.4 (D22). */
export const MAX_DEPTH = 3;

/**
 * Build the tree and number it in one pass.
 *
 * Only `numbered` siblings consume a counter, so a bullet dropped between 3.2
 * and 3.3 leaves both alone. Children of a bullet inherit the nearest numbered
 * ancestor's number, which keeps `3.2.1` meaningful under a bulleted parent.
 */
export function buildRulebook(nodes: RuleNode[]): NumberedNode[] {
  const childrenOf = new Map<string | null, RuleNode[]>();
  for (const node of nodes) {
    const list = childrenOf.get(node.parentId) ?? [];
    list.push(node);
    childrenOf.set(node.parentId, list);
  }
  for (const list of childrenOf.values()) {
    list.sort((a, b) => a.position - b.position);
  }

  // Children of a bullet inherit the nearest numbered ancestor's number, which
  // can collide with that ancestor's own numbered children — 1.1 the sub-point
  // and 1.1 under the bullet. Numbers may repeat; anchors may not, because a
  // dispute is settled by a link.
  const usedAnchors = new Set<string>();
  const uniqueAnchor = (candidate: string, id: string) => {
    if (!usedAnchors.has(candidate)) {
      usedAnchors.add(candidate);
      return candidate;
    }
    const fallback = `${candidate}-${id.slice(0, 8)}`;
    usedAnchors.add(fallback);
    return fallback;
  };

  // A parent that is not in `nodes` (a partial fetch) would orphan its children;
  // treating only null-parented nodes as roots keeps the output well-formed.
  const build = (parentId: string | null, parentNumber: string): NumberedNode[] => {
    let counter = 0;
    return (childrenOf.get(parentId) ?? []).map((node) => {
      const number =
        node.style === "numbered"
          ? parentNumber
            ? `${parentNumber}.${++counter}`
            : `${++counter}`
          : null;
      return {
        ...node,
        number,
        anchor: uniqueAnchor((number ?? node.id).replaceAll(".", "-"), node.id),
        children: build(node.id, number ?? parentNumber),
      };
    });
  };

  return build(null, "");
}

/** Depth-first walk, so a caller can render or search without re-recursing. */
export function flattenRulebook(nodes: NumberedNode[]): NumberedNode[] {
  const out: NumberedNode[] = [];
  const visit = (list: NumberedNode[]) => {
    for (const node of list) {
      out.push(node);
      visit(node.children);
    }
  };
  visit(nodes);
  return out;
}

/** How many rows a delete would take with it, for the confirmation text. */
export function countDescendants(nodes: RuleNode[], id: string): number {
  const childrenOf = new Map<string | null, RuleNode[]>();
  for (const node of nodes) {
    const list = childrenOf.get(node.parentId) ?? [];
    list.push(node);
    childrenOf.set(node.parentId, list);
  }
  let total = 0;
  const visit = (parentId: string) => {
    for (const child of childrenOf.get(parentId) ?? []) {
      total += 1;
      visit(child.id);
    }
  };
  visit(id);
  return total;
}

/** Where a node ends up: its new parent, and its index among that parent's children. */
export type MoveTarget = { parentId: string | null; index: number };

/** One row the server has to write. */
export type RuleUpdate = {
  id: string;
  parentId?: string | null;
  depth?: number;
  position?: number;
};

export type MovePlan =
  | { ok: true; updates: RuleUpdate[] }
  | { ok: false; reason: string };

/** Children of one parent, in order. */
function siblingsOf(nodes: RuleNode[], parentId: string | null): RuleNode[] {
  return nodes
    .filter((node) => node.parentId === parentId)
    .sort((a, b) => a.position - b.position);
}

/** A node and everything beneath it. */
export function subtreeOf(nodes: RuleNode[], id: string): RuleNode[] {
  const out: RuleNode[] = [];
  const visit = (parentId: string) => {
    for (const child of nodes.filter((node) => node.parentId === parentId)) {
      out.push(child);
      visit(child.id);
    }
  };
  visit(id);
  return out;
}

/**
 * Work out every row a move has to change — dragging, indenting, outdenting and
 * nudging up or down are all this one operation.
 *
 * Pure and total: it refuses rather than throws, and it produces the *whole*
 * ordered list for both affected sibling groups, so positions stay gap-free and
 * "move between parents" is just two renumbered lists (spec 08 §2). Depth is
 * carried down the subtree, and a move that would push any descendant past
 * 1.2.3.4 is refused before anything is written.
 */
export function planMove(
  nodes: RuleNode[],
  id: string,
  target: MoveTarget,
): MovePlan {
  const node = nodes.find((candidate) => candidate.id === id);
  if (!node) return { ok: false, reason: "That rule point no longer exists." };

  const parent = target.parentId
    ? nodes.find((candidate) => candidate.id === target.parentId)
    : null;
  if (target.parentId && !parent)
    return { ok: false, reason: "That section no longer exists." };

  // Dropping a point inside its own subtree would detach the whole branch from
  // the tree — it would still exist, and nothing would ever render it again.
  const descendants = subtreeOf(nodes, id);
  if (target.parentId === id || descendants.some((d) => d.id === target.parentId))
    return { ok: false, reason: "A point cannot be nested inside itself." };

  const newDepth = parent ? parent.depth + 1 : 0;
  const deepest = descendants.reduce((max, d) => Math.max(max, d.depth), node.depth);
  if (newDepth + (deepest - node.depth) > MAX_DEPTH)
    return {
      ok: false,
      reason: "Nesting this any deeper would pass 1.2.3.4, the deepest level.",
    };

  const sameParent = node.parentId === target.parentId;
  const updates = new Map<string, RuleUpdate>();
  const set = (update: RuleUpdate) => {
    updates.set(update.id, { ...updates.get(update.id), ...update });
  };

  // The destination list, with the node inserted where it was dropped.
  const destination = siblingsOf(nodes, target.parentId).filter((s) => s.id !== id);
  const index = Math.max(0, Math.min(target.index, destination.length));
  destination.splice(index, 0, node);

  destination.forEach((sibling, position) => {
    if (sibling.id === id) {
      set({ id, parentId: target.parentId, depth: newDepth, position });
    } else if (sibling.position !== position) {
      set({ id: sibling.id, position });
    }
  });

  // The list it left, closed up.
  if (!sameParent) {
    siblingsOf(nodes, node.parentId)
      .filter((sibling) => sibling.id !== id)
      .forEach((sibling, position) => {
        if (sibling.position !== position) set({ id: sibling.id, position });
      });
  }

  // The subtree keeps its shape; every node in it simply changes level.
  const shift = newDepth - node.depth;
  if (shift !== 0) {
    for (const descendant of descendants) {
      set({ id: descendant.id, depth: descendant.depth + shift });
    }
  }

  return { ok: true, updates: [...updates.values()] };
}

/** A short label for a node, used in menus and confirmations. */
export function ruleLabel(node: RuleNode): string {
  const text = (node.heading ?? node.body).trim();
  if (text.length === 0) return "Untitled point";
  const firstLine = text.split("\n")[0];
  return firstLine.length > 60 ? `${firstLine.slice(0, 57)}…` : firstLine;
}

/**
 * The serialised form stored in `rule_publications.content` — the flat list,
 * not the tree, so a publication can be fed straight back through
 * `buildRulebook` and always numbers identically to the draft it came from.
 */
export type RulebookPublication = {
  version: 1;
  nodes: RuleNode[];
};

export function isPublication(value: unknown): value is RulebookPublication {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { version?: unknown; nodes?: unknown };
  return candidate.version === 1 && Array.isArray(candidate.nodes);
}

/**
 * True when the draft differs from what was published, so the admin header can
 * say "3 unpublished changes" instead of leaving people guessing.
 *
 * Compares the fields that affect what a reader sees; `updated_at` and
 * `created_at` are deliberately excluded, so re-saving identical text does not
 * light up the badge.
 */
export function countUnpublishedChanges(
  draft: RuleNode[],
  published: RuleNode[],
): number {
  const key = (node: RuleNode) =>
    JSON.stringify([
      node.parentId,
      node.position,
      node.depth,
      node.style,
      node.heading ?? "",
      node.body,
    ]);

  const before = new Map(published.map((node) => [node.id, key(node)]));
  let changes = 0;

  for (const node of draft) {
    const previous = before.get(node.id);
    if (previous === undefined || previous !== key(node)) changes += 1;
    before.delete(node.id);
  }

  // Whatever is left was published and has since been deleted.
  return changes + before.size;
}

/**
 * The rulebook, narrowed to what matches a search.
 *
 * A published rulebook runs to hundreds of points across four levels, so
 * scrolling for "how many substitutes" is genuinely hard. A match keeps its
 * whole subtree — a rule read without its sub-points is a rule half-read —
 * and every ancestor above it, because "3.4.2" means nothing arriving without
 * the section it belongs to.
 *
 * A branch nobody matched disappears entirely. Numbers are left as they were,
 * so a rule cited from a search is the same rule number as in the full book.
 */
export function filterRulebook(tree: NumberedNode[], query: string): NumberedNode[] {
  const q = normaliseSearch(query);
  if (!q) return tree;

  const words = q.split(" ");
  const hit = (node: NumberedNode) => {
    const haystack = normaliseSearch(
      [node.number ?? "", node.heading ?? "", node.body].join(" "),
    );
    return words.every((word) => haystack.includes(word));
  };

  const walk = (nodes: NumberedNode[]): NumberedNode[] => {
    const kept: NumberedNode[] = [];
    for (const node of nodes) {
      if (hit(node)) {
        // Matched: keep it and everything under it, untouched.
        kept.push(node);
        continue;
      }
      const children = walk(node.children);
      // Not matched, but something below it was — keep it for the context.
      if (children.length > 0) kept.push({ ...node, children });
    }
    return kept;
  };

  return walk(tree);
}

/** How many points a filtered tree actually contains. */
export function countRules(tree: NumberedNode[]): number {
  return tree.reduce((total, node) => total + 1 + countRules(node.children), 0);
}

/** Case and accents should not decide whether a rule is found. */
function normaliseSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
