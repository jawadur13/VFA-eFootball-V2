"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { loadDraft } from "@/server/admin/rulebook";
import { MAX_DEPTH, countDescendants, type RuleNode, type RuleStyle } from "@/lib/rulebook";
import { invalidLinks } from "@/lib/markdown";

/**
 * Structural edits to the rulebook tree (spec 08 §5).
 *
 * Two rules hold everything together:
 *
 * 1. `position` is gap-free per sibling group. Every operation rewrites the
 *    affected group as `0..n-1`, so there is no fractional-index drift and
 *    "move between parents" is just two renumbered lists.
 * 2. `depth` is always `parent.depth + 1`. Re-parenting shifts the whole
 *    subtree, and is refused if that would push any descendant past 1.2.3.4.
 */

const STYLES: RuleStyle[] = ["numbered", "bullet", "plain"];

function childrenOf(nodes: RuleNode[], parentId: string | null): RuleNode[] {
  return nodes
    .filter((node) => node.parentId === parentId)
    .sort((a, b) => a.position - b.position);
}

function subtree(nodes: RuleNode[], id: string): RuleNode[] {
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

/** Rewrite one sibling group as 0..n-1. */
async function renumber(
  supabase: Awaited<ReturnType<typeof authedClient>>,
  ordered: RuleNode[],
): Promise<string | null> {
  for (const [index, node] of ordered.entries()) {
    if (node.position === index) continue;
    const { error } = await supabase
      .from("rule_nodes")
      .update({ position: index })
      .eq("id", node.id);
    if (error) return error.message;
  }
  return null;
}

export async function addRule(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("rules.manage");
    const supabase = await authedClient();

    const parentId = String(formData.get("parent_id") ?? "") || null;
    const afterId = String(formData.get("after_id") ?? "") || null;

    const nodes = await loadDraft();
    const parent = parentId ? nodes.find((node) => node.id === parentId) : null;
    if (parentId && !parent) return fail("That section no longer exists.");

    const depth = parent ? parent.depth + 1 : 0;
    if (depth > MAX_DEPTH)
      return fail("A rule point can only go four levels deep (1.2.3.4).");

    const siblings = childrenOf(nodes, parentId);
    const index = afterId
      ? siblings.findIndex((node) => node.id === afterId) + 1
      : siblings.length;

    const { data, error } = await supabase
      .from("rule_nodes")
      .insert({ parent_id: parentId, position: index, depth, style: "numbered", body: "" })
      .select("id")
      .single();
    if (error) return fail(error.message);

    // Everything after the insertion point shifts down by one.
    const reordered = [...siblings];
    reordered.splice(index, 0, {
      id: data.id,
      parentId,
      position: index,
      depth,
      style: "numbered",
      heading: null,
      body: "",
    });
    const renumberError = await renumber(supabase, reordered);
    if (renumberError) return fail(renumberError);

    await writeAudit(actor, {
      action: "rules.add",
      entity: "rule_nodes",
      entityId: data.id,
      after: { parent_id: parentId, depth },
    });
    expire("rule_nodes", "rule_publications");
    revalidatePath("/admin/rules");
    return ok;
  });
}

export async function updateRule(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("rules.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing rule point.");

    const heading = String(formData.get("heading") ?? "").trim();
    const body = String(formData.get("body") ?? "");
    const style = String(formData.get("style") ?? "numbered") as RuleStyle;
    if (!STYLES.includes(style)) return fail("Unknown style.");

    const broken = invalidLinks(body);
    if (broken.length > 0)
      return fail(
        `These link targets cannot be followed: ${broken.join(", ")}. Use a site path or an https:// address.`,
      );

    if (heading.length === 0 && body.trim().length === 0)
      return fail("A rule point needs a heading, some text, or both.");

    const { error } = await supabase
      .from("rule_nodes")
      .update({ heading: heading || null, body, style })
      .eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "rules.update",
      entity: "rule_nodes",
      entityId: id,
      after: { style, heading: heading || null },
    });
    expire("rule_nodes", "rule_publications");
    revalidatePath("/admin/rules");
    return ok;
  });
}

export async function moveRule(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("rules.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const direction = String(formData.get("direction") ?? "");
    if (!id || (direction !== "up" && direction !== "down"))
      return fail("Missing rule point or direction.");

    const nodes = await loadDraft();
    const node = nodes.find((candidate) => candidate.id === id);
    if (!node) return fail("That rule point no longer exists.");

    const siblings = childrenOf(nodes, node.parentId);
    const index = siblings.findIndex((candidate) => candidate.id === id);
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= siblings.length) return ok; // already at the end

    const reordered = [...siblings];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    const error = await renumber(supabase, reordered);
    if (error) return fail(error);

    await writeAudit(actor, {
      action: "rules.move",
      entity: "rule_nodes",
      entityId: id,
      after: { direction },
    });
    expire("rule_nodes", "rule_publications");
    revalidatePath("/admin/rules");
    return ok;
  });
}

/** Re-parent to the previous sibling, carrying the subtree down a level. */
export async function indentRule(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("rules.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing rule point.");

    const nodes = await loadDraft();
    const node = nodes.find((candidate) => candidate.id === id);
    if (!node) return fail("That rule point no longer exists.");

    const siblings = childrenOf(nodes, node.parentId);
    const index = siblings.findIndex((candidate) => candidate.id === id);
    if (index === 0)
      return fail("There is no point above this one to nest it under.");

    const newParent = siblings[index - 1];
    const descendants = subtree(nodes, id);
    const deepest = descendants.reduce((max, d) => Math.max(max, d.depth), node.depth);
    if (deepest + 1 > MAX_DEPTH)
      return fail("Nesting this any deeper would pass 1.2.3.4, the deepest level.");

    const newSiblings = childrenOf(nodes, newParent.id);
    const { error } = await supabase
      .from("rule_nodes")
      .update({
        parent_id: newParent.id,
        depth: newParent.depth + 1,
        position: newSiblings.length,
      })
      .eq("id", id);
    if (error) return fail(error.message);

    // The subtree keeps its shape; every node in it simply drops a level.
    const shift = newParent.depth + 1 - node.depth;
    for (const descendant of descendants) {
      const { error: depthError } = await supabase
        .from("rule_nodes")
        .update({ depth: descendant.depth + shift })
        .eq("id", descendant.id);
      if (depthError) return fail(depthError.message);
    }

    const remaining = siblings.filter((candidate) => candidate.id !== id);
    const renumberError = await renumber(supabase, remaining);
    if (renumberError) return fail(renumberError);

    await writeAudit(actor, {
      action: "rules.indent",
      entity: "rule_nodes",
      entityId: id,
      after: { parent_id: newParent.id },
    });
    expire("rule_nodes", "rule_publications");
    revalidatePath("/admin/rules");
    return ok;
  });
}

/** Re-parent to the grandparent, landing directly after the old parent. */
export async function outdentRule(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("rules.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing rule point.");

    const nodes = await loadDraft();
    const node = nodes.find((candidate) => candidate.id === id);
    if (!node) return fail("That rule point no longer exists.");
    if (node.parentId === null) return fail("This is already a top-level section.");

    const parent = nodes.find((candidate) => candidate.id === node.parentId);
    if (!parent) return fail("That section no longer exists.");

    const uncles = childrenOf(nodes, parent.parentId);
    const parentIndex = uncles.findIndex((candidate) => candidate.id === parent.id);

    const { error } = await supabase
      .from("rule_nodes")
      .update({ parent_id: parent.parentId, depth: parent.depth, position: parentIndex + 1 })
      .eq("id", id);
    if (error) return fail(error.message);

    const shift = parent.depth - node.depth;
    for (const descendant of subtree(nodes, id)) {
      const { error: depthError } = await supabase
        .from("rule_nodes")
        .update({ depth: descendant.depth + shift })
        .eq("id", descendant.id);
      if (depthError) return fail(depthError.message);
    }

    const reordered = [...uncles];
    reordered.splice(parentIndex + 1, 0, { ...node, parentId: parent.parentId });
    const renumberError = await renumber(supabase, reordered);
    if (renumberError) return fail(renumberError);

    const oldSiblings = childrenOf(nodes, node.parentId).filter((c) => c.id !== id);
    const siblingError = await renumber(supabase, oldSiblings);
    if (siblingError) return fail(siblingError);

    await writeAudit(actor, {
      action: "rules.outdent",
      entity: "rule_nodes",
      entityId: id,
      after: { parent_id: parent.parentId },
    });
    expire("rule_nodes", "rule_publications");
    revalidatePath("/admin/rules");
    return ok;
  });
}

export async function deleteRule(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("rules.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing rule point.");

    const nodes = await loadDraft();
    const node = nodes.find((candidate) => candidate.id === id);
    if (!node) return fail("That rule point no longer exists.");

    const removed = countDescendants(nodes, id) + 1;

    // The foreign key cascades, so the subtree goes with it in one statement.
    const { error } = await supabase.from("rule_nodes").delete().eq("id", id);
    if (error) return fail(error.message);

    const remaining = childrenOf(nodes, node.parentId).filter((c) => c.id !== id);
    const renumberError = await renumber(supabase, remaining);
    if (renumberError) return fail(renumberError);

    await writeAudit(actor, {
      action: "rules.delete",
      entity: "rule_nodes",
      entityId: id,
      before: { removed },
    });
    expire("rule_nodes", "rule_publications");
    revalidatePath("/admin/rules");
    return ok;
  });
}

/**
 * Publish the whole document (D24).
 *
 * The flat node list is stored rather than the numbered tree, so a publication
 * fed back through `buildRulebook` numbers identically to the draft it came
 * from — the numbers are still never stored.
 */
export async function publishRulebook(): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("rules.manage");
    const supabase = await authedClient();

    const nodes = await loadDraft();
    if (nodes.length === 0)
      return fail("There is nothing to publish yet.");

    const { error } = await supabase.from("rule_publications").insert({
      content: { version: 1, nodes } as never,
      published_by: actor.id,
    });
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "rules.publish",
      entity: "rule_publications",
      after: { nodes: nodes.length },
    });

    expire("rule_nodes", "rule_publications");
    revalidatePath("/admin/rules");
    expire("rule_nodes", "rule_publications");
    revalidatePath("/rules");
    return ok;
  });
}
