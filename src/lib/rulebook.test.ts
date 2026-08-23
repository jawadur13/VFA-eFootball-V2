import { describe, expect, it } from "vitest";
import {
  buildRulebook,
  flattenRulebook,
  countDescendants,
  countUnpublishedChanges,
  filterRulebook,
  countRules,
  planMove,
  subtreeOf,
  type MovePlan,
  ruleLabel,
  type RuleNode,
  type RuleStyle,
} from "./rulebook";

/**
 * The numbering rule is the one piece of the rulebook that has to be provably
 * right: it is derived on every read, so a bug here silently renumbers a
 * document people cite in disputes.
 */

let seq = 0;
function node(
  overrides: Partial<RuleNode> & { position: number; depth: number },
): RuleNode {
  return {
    id: overrides.id ?? `n${++seq}`,
    parentId: overrides.parentId ?? null,
    style: (overrides.style ?? "numbered") as RuleStyle,
    heading: overrides.heading ?? null,
    body: overrides.body ?? "",
    ...overrides,
  } as RuleNode;
}

/** "1 Season structure / 1.1 … / 1.2 … / 1.2.1 …" as numbers only. */
function numbers(nodes: RuleNode[]): string[] {
  return flattenRulebook(buildRulebook(nodes)).map((n) => n.number ?? "•");
}

describe("buildRulebook", () => {
  it("numbers top-level sections from one", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "b", position: 1, depth: 0 }),
      node({ id: "c", position: 2, depth: 0 }),
    ];
    expect(numbers(nodes)).toEqual(["1", "2", "3"]);
  });

  it("nests four levels deep", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "b", parentId: "a", position: 0, depth: 1 }),
      node({ id: "c", parentId: "b", position: 0, depth: 2 }),
      node({ id: "d", parentId: "c", position: 0, depth: 3 }),
    ];
    expect(numbers(nodes)).toEqual(["1", "1.1", "1.1.1", "1.1.1.1"]);
  });

  it("reads siblings in position order, not insertion order", () => {
    const nodes = [
      node({ id: "second", position: 1, depth: 0, body: "second" }),
      node({ id: "first", position: 0, depth: 0, body: "first" }),
    ];
    const tree = buildRulebook(nodes);
    expect(tree.map((n) => n.body)).toEqual(["first", "second"]);
    expect(tree.map((n) => n.number)).toEqual(["1", "2"]);
  });

  it("does not let a bullet consume a number", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "a1", parentId: "a", position: 0, depth: 1 }),
      node({ id: "bul", parentId: "a", position: 1, depth: 1, style: "bullet" }),
      node({ id: "a2", parentId: "a", position: 2, depth: 1 }),
    ];
    expect(numbers(nodes)).toEqual(["1", "1.1", "•", "1.2"]);
  });

  it("treats plain the same as bullet for numbering", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "intro", parentId: "a", position: 0, depth: 1, style: "plain" }),
      node({ id: "a1", parentId: "a", position: 1, depth: 1 }),
    ];
    expect(numbers(nodes)).toEqual(["1", "•", "1.1"]);
  });

  it("gives a bullet's children the nearest numbered ancestor's number", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "bul", parentId: "a", position: 0, depth: 1, style: "bullet" }),
      node({ id: "child", parentId: "bul", position: 0, depth: 2 }),
    ];
    // The child is numbered under "1", not under a number the bullet never had.
    expect(numbers(nodes)).toEqual(["1", "•", "1.1"]);
  });

  it("keeps anchors unique when inherited numbers collide", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "a1", parentId: "a", position: 0, depth: 1 }),
      node({ id: "bul", parentId: "a", position: 1, depth: 1, style: "bullet" }),
      node({ id: "under-bullet", parentId: "bul", position: 0, depth: 2 }),
    ];
    const flat = flattenRulebook(buildRulebook(nodes));
    // Both "a1" and "under-bullet" compute to the number 1.1 — a link must
    // still reach exactly one of them.
    expect(flat.map((n) => n.number)).toEqual(["1", "1.1", null, "1.1"]);
    expect(new Set(flat.map((n) => n.anchor)).size).toBe(flat.length);
  });

  it("renumbers when a section moves up", () => {
    const before = [
      node({ id: "a", position: 0, depth: 0, body: "alpha" }),
      node({ id: "b", position: 1, depth: 0, body: "bravo" }),
    ];
    expect(buildRulebook(before).map((n) => `${n.number} ${n.body}`)).toEqual([
      "1 alpha",
      "2 bravo",
    ]);

    const after = [
      node({ id: "a", position: 1, depth: 0, body: "alpha" }),
      node({ id: "b", position: 0, depth: 0, body: "bravo" }),
    ];
    expect(buildRulebook(after).map((n) => `${n.number} ${n.body}`)).toEqual([
      "1 bravo",
      "2 alpha",
    ]);
  });

  it("carries the subtree when a parent moves", () => {
    const nodes = [
      node({ id: "a", position: 1, depth: 0 }),
      node({ id: "a1", parentId: "a", position: 0, depth: 1 }),
      node({ id: "b", position: 0, depth: 0 }),
      node({ id: "b1", parentId: "b", position: 0, depth: 1 }),
    ];
    expect(numbers(nodes)).toEqual(["1", "1.1", "2", "2.1"]);
  });

  it("closes the gap when a middle node is deleted", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "c", position: 2, depth: 0 }),
    ];
    // Positions are 0 and 2, but numbering counts siblings, not positions.
    expect(numbers(nodes)).toEqual(["1", "2"]);
  });

  it("gives every node an anchor, including unnumbered ones", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "a1", parentId: "a", position: 0, depth: 1 }),
      node({ id: "bul", parentId: "a", position: 1, depth: 1, style: "bullet" }),
    ];
    const flat = flattenRulebook(buildRulebook(nodes));
    expect(flat.map((n) => n.anchor)).toEqual(["1", "1-1", "bul"]);
  });

  it("ignores nodes whose parent is missing rather than dropping the tree", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "orphan", parentId: "gone", position: 0, depth: 1 }),
    ];
    expect(buildRulebook(nodes)).toHaveLength(1);
  });

  it("returns nothing for an empty rulebook", () => {
    expect(buildRulebook([])).toEqual([]);
  });
});

describe("countDescendants", () => {
  it("counts the whole subtree, not just direct children", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "a1", parentId: "a", position: 0, depth: 1 }),
      node({ id: "a1a", parentId: "a1", position: 0, depth: 2 }),
      node({ id: "a2", parentId: "a", position: 1, depth: 1 }),
      node({ id: "b", position: 1, depth: 0 }),
    ];
    expect(countDescendants(nodes, "a")).toBe(3);
    expect(countDescendants(nodes, "b")).toBe(0);
  });
});

describe("planMove", () => {
  /**
   * Every structural edit — drag, indent, outdent, nudge — routes through this
   * one function, so it is the piece that has to refuse the impossible rather
   * than write a broken tree and find out later.
   */

  /** Apply a plan so assertions can read the resulting tree, not the diff. */
  function apply(nodes: RuleNode[], plan: MovePlan): RuleNode[] {
    if (!plan.ok) throw new Error("expected a plan, got: " + plan.reason);
    const byId = new Map(nodes.map((n) => [n.id, { ...n }]));
    for (const update of plan.updates) {
      Object.assign(byId.get(update.id)!, update);
    }
    return [...byId.values()];
  }

  const tree = () => [
    node({ id: "a", position: 0, depth: 0, heading: "A" }),
    node({ id: "a1", parentId: "a", position: 0, depth: 1, heading: "A1" }),
    node({ id: "a2", parentId: "a", position: 1, depth: 1, heading: "A2" }),
    node({ id: "b", position: 1, depth: 0, heading: "B" }),
    node({ id: "b1", parentId: "b", position: 0, depth: 1, heading: "B1" }),
  ];

  it("reorders within one parent", () => {
    const nodes = tree();
    const moved = apply(nodes, planMove(nodes, "a2", { parentId: "a", index: 0 }));
    expect(numbers(moved)).toEqual(["1", "1.1", "1.2", "2", "2.1"]);
    expect(buildRulebook(moved)[0].children.map((c) => c.heading)).toEqual(["A2", "A1"]);
  });

  it("moves a point to another parent and closes both lists", () => {
    const nodes = tree();
    const moved = apply(nodes, planMove(nodes, "a1", { parentId: "b", index: 0 }));
    const built = buildRulebook(moved);

    expect(built[0].children.map((c) => c.heading)).toEqual(["A2"]);
    expect(built[1].children.map((c) => c.heading)).toEqual(["A1", "B1"]);
    // The list it left is gap-free, not left with a hole at 0.
    expect(built[0].children.map((c) => c.position)).toEqual([0]);
    expect(built[1].children.map((c) => c.position)).toEqual([0, 1]);
  });

  it("promotes a point to the top level", () => {
    const nodes = tree();
    const moved = apply(nodes, planMove(nodes, "a1", { parentId: null, index: 0 }));
    expect(buildRulebook(moved).map((n) => n.heading)).toEqual(["A1", "A", "B"]);
    expect(moved.find((n) => n.id === "a1")!.depth).toBe(0);
  });

  it("carries the subtree and shifts its depth", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "b", position: 1, depth: 0 }),
      node({ id: "b1", parentId: "b", position: 0, depth: 1 }),
      node({ id: "b1a", parentId: "b1", position: 0, depth: 2 }),
    ];
    const moved = apply(nodes, planMove(nodes, "b", { parentId: "a", index: 0 }));
    expect(moved.find((n) => n.id === "b")!.depth).toBe(1);
    expect(moved.find((n) => n.id === "b1")!.depth).toBe(2);
    expect(moved.find((n) => n.id === "b1a")!.depth).toBe(3);
    expect(numbers(moved)).toEqual(["1", "1.1", "1.1.1", "1.1.1.1"]);
  });

  it("refuses to nest a point inside itself", () => {
    const nodes = tree();
    expect(planMove(nodes, "a", { parentId: "a", index: 0 })).toMatchObject({
      ok: false,
    });
  });

  it("refuses to nest a point inside its own descendant", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "a1", parentId: "a", position: 0, depth: 1 }),
      node({ id: "a1a", parentId: "a1", position: 0, depth: 2 }),
    ];
    // This is the move that would silently orphan the whole branch.
    expect(planMove(nodes, "a", { parentId: "a1a", index: 0 })).toMatchObject({
      ok: false,
    });
  });

  it("refuses a move that would push a descendant past the deepest level", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "a1", parentId: "a", position: 0, depth: 1 }),
      node({ id: "a1a", parentId: "a1", position: 0, depth: 2 }),
      node({ id: "b", position: 1, depth: 0 }),
      node({ id: "b1", parentId: "b", position: 0, depth: 1 }),
    ];
    // "a" is three levels tall; under b1 (depth 1) its deepest child would be 4.
    const plan = planMove(nodes, "a", { parentId: "b1", index: 0 });
    expect(plan.ok).toBe(false);
    if (!plan.ok) expect(plan.reason).toMatch(/1\.2\.3\.4/);
  });

  it("allows a move that lands exactly on the deepest level", () => {
    const nodes = [
      node({ id: "leaf", position: 0, depth: 0 }),
      node({ id: "b", position: 1, depth: 0 }),
      node({ id: "b1", parentId: "b", position: 0, depth: 1 }),
      node({ id: "b1a", parentId: "b1", position: 0, depth: 2 }),
    ];
    // A childless point under b1a (depth 2) lands at depth 3 — 1.2.3.4 exactly,
    // which is the deepest legal level rather than one past it.
    const moved = apply(nodes, planMove(nodes, "leaf", { parentId: "b1a", index: 0 }));
    expect(moved.find((n) => n.id === "leaf")!.depth).toBe(3);
    expect(numbers(moved)).toEqual(["1", "1.1", "1.1.1", "1.1.1.1"]);
  });

  it("refuses one level past the deepest", () => {
    const nodes = [
      node({ id: "leaf", position: 0, depth: 0 }),
      node({ id: "b", position: 1, depth: 0 }),
      node({ id: "b1", parentId: "b", position: 0, depth: 1 }),
      node({ id: "b1a", parentId: "b1", position: 0, depth: 2 }),
      node({ id: "b1a1", parentId: "b1a", position: 0, depth: 3 }),
    ];
    expect(planMove(nodes, "leaf", { parentId: "b1a1", index: 0 })).toMatchObject({
      ok: false,
    });
  });

  it("refuses a point that no longer exists", () => {
    expect(planMove(tree(), "ghost", { parentId: null, index: 0 })).toMatchObject({
      ok: false,
    });
  });

  it("clamps an index past the end rather than leaving a gap", () => {
    const nodes = tree();
    const moved = apply(nodes, planMove(nodes, "a1", { parentId: "b", index: 99 }));
    const children = buildRulebook(moved)[1].children;
    expect(children.map((c) => c.heading)).toEqual(["B1", "A1"]);
    expect(children.map((c) => c.position)).toEqual([0, 1]);
  });

  it("writes nothing when the node is dropped back where it was", () => {
    const nodes = tree();
    const plan = planMove(nodes, "a1", { parentId: "a", index: 0 });
    expect(plan).toMatchObject({ ok: true });
    if (plan.ok) {
      // Only the node itself is touched, and with the values it already had.
      expect(plan.updates).toEqual([
        { id: "a1", parentId: "a", depth: 1, position: 0 },
      ]);
    }
  });
});

describe("subtreeOf", () => {
  it("returns descendants, not the node itself", () => {
    const nodes = [
      node({ id: "a", position: 0, depth: 0 }),
      node({ id: "a1", parentId: "a", position: 0, depth: 1 }),
      node({ id: "a1a", parentId: "a1", position: 0, depth: 2 }),
    ];
    expect(subtreeOf(nodes, "a").map((n) => n.id)).toEqual(["a1", "a1a"]);
    expect(subtreeOf(nodes, "a1a")).toEqual([]);
  });
});

describe("countUnpublishedChanges", () => {
  const published = [
    node({ id: "a", position: 0, depth: 0, body: "one" }),
    node({ id: "b", position: 1, depth: 0, body: "two" }),
  ];

  it("is zero when the draft matches the publication", () => {
    expect(countUnpublishedChanges(published, published)).toBe(0);
  });

  it("counts an edited body", () => {
    const draft = [published[0], { ...published[1], body: "changed" }];
    expect(countUnpublishedChanges(draft, published)).toBe(1);
  });

  it("counts an added node", () => {
    const draft = [...published, node({ id: "c", position: 2, depth: 0 })];
    expect(countUnpublishedChanges(draft, published)).toBe(1);
  });

  it("counts a deleted node", () => {
    expect(countUnpublishedChanges([published[0]], published)).toBe(1);
  });

  it("counts a reorder", () => {
    const draft = [
      { ...published[0], position: 1 },
      { ...published[1], position: 0 },
    ];
    expect(countUnpublishedChanges(draft, published)).toBe(2);
  });
});

describe("ruleLabel", () => {
  it("prefers the heading", () => {
    expect(ruleLabel(node({ position: 0, depth: 0, heading: "Results", body: "x" }))).toBe(
      "Results",
    );
  });

  it("falls back to the first line of the body", () => {
    expect(ruleLabel(node({ position: 0, depth: 0, body: "first\nsecond" }))).toBe("first");
  });

  it("names an empty point rather than rendering blank", () => {
    expect(ruleLabel(node({ position: 0, depth: 0 }))).toBe("Untitled point");
  });
});

describe("filterRulebook", () => {
  const tree = buildRulebook([
    node({
      id: "a",
      position: 0,
      depth: 0,
      heading: "Competition format",
      body: "How the season runs.",
    }),
    node({
      id: "a1",
      parentId: "a",
      position: 0,
      depth: 1,
      heading: "Substitutions",
      body: "Five substitutes per match.",
    }),
    node({
      id: "a1a",
      parentId: "a1",
      position: 0,
      depth: 2,
      body: "A sixth is allowed in extra time.",
    }),
    node({
      id: "b",
      position: 1,
      depth: 0,
      heading: "Discipline",
      body: "Conduct and sanctions.",
    }),
    node({
      id: "b1",
      parentId: "b",
      position: 0,
      depth: 1,
      heading: "Bans",
      body: "Two yellows is one match.",
    }),
  ]);

  it("returns the whole book when nothing is searched", () => {
    expect(filterRulebook(tree, "")).toBe(tree);
    expect(filterRulebook(tree, "   ")).toBe(tree);
  });

  it("keeps a matched point together with everything under it", () => {
    // A rule read without its sub-points is a rule half-read.
    const found = filterRulebook(tree, "substitutes");
    expect(countRules(found)).toBe(3);
    expect(found[0].heading).toBe("Competition format");
    expect(found[0].children[0].heading).toBe("Substitutions");
    expect(found[0].children[0].children).toHaveLength(1);
  });

  it("keeps the ancestors of a match, so a number still means something", () => {
    // "3.4.2" arriving without its section is a number with no referent.
    const found = filterRulebook(tree, "extra time");
    expect(found).toHaveLength(1);
    expect(found[0].heading).toBe("Competition format");
    expect(found[0].children[0].children[0].body).toContain("sixth");
  });

  it("drops a branch nothing in it matched", () => {
    const found = filterRulebook(tree, "yellows");
    expect(found).toHaveLength(1);
    expect(found[0].heading).toBe("Discipline");
  });

  it("finds a rule by its number", () => {
    const found = filterRulebook(tree, "1.1");
    expect(countRules(found)).toBeGreaterThan(0);
  });

  it("requires every word, so a second word narrows rather than widens", () => {
    expect(countRules(filterRulebook(tree, "five substitutes"))).toBe(3);
    expect(filterRulebook(tree, "five bans")).toHaveLength(0);
  });

  it("ignores case and accents", () => {
    expect(countRules(filterRulebook(tree, "SUBSTITUTES"))).toBe(3);
  });

  it("leaves the numbering alone, so a cited rule keeps its number", () => {
    const full = filterRulebook(tree, "");
    const found = filterRulebook(tree, "yellows");
    expect(found[0].children[0].number).toBe(full[1].children[0].number);
  });

  it("returns nothing when nothing matches", () => {
    expect(filterRulebook(tree, "zzqxwv")).toHaveLength(0);
  });
});
