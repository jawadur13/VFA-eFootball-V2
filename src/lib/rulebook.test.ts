import { describe, expect, it } from "vitest";
import {
  buildRulebook,
  flattenRulebook,
  countDescendants,
  countUnpublishedChanges,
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
