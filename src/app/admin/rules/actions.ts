"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { loadDraft } from "@/server/admin/rulebook";
import {
  MAX_DEPTH,
  countDescendants,
  planMove,
  type MoveTarget,
  type RuleNode,
  type RuleStyle,
  type RuleUpdate,
} from "@/lib/rulebook";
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

/**
 * Apply a plan the planner produced.
 *
 * Positions are not unique-constrained, so an intermediate duplicate while the
 * rows are written one at a time is harmless — the whole group is rewritten
 * before anyone reads it again.
 */
async function applyPlan(
  supabase: Awaited<ReturnType<typeof authedClient>>,
  updates: RuleUpdate[],
): Promise<string | null> {
  for (const update of updates) {
    const patch: {
      parent_id?: string | null;
      depth?: number;
      position?: number;
    } = {};
    if (update.parentId !== undefined) patch.parent_id = update.parentId;
    if (update.depth !== undefined) patch.depth = update.depth;
    if (update.position !== undefined) patch.position = update.position;
    if (Object.keys(patch).length === 0) continue;

    const { error } = await supabase.from("rule_nodes").update(patch).eq("id", update.id);
    if (error) return error.message;
  }
  return null;
}

/**
 * Every structural move goes through here.
 *
 * Nudging up, indenting, outdenting and dragging differ only in how they work
 * out the target — the validation, the renumbering of both sibling lists and
 * the depth shift down the subtree are one tested function (`planMove`), so
 * they cannot disagree about what is legal.
 */
async function performMove(
  id: string,
  toTarget: (nodes: RuleNode[]) => MoveTarget | { error: string } | null,
  action: string,
): Promise<ActionResult> {
  const actor = await requireCapability("rules.manage");
  const supabase = await authedClient();

  const nodes = await loadDraft();
  const target = toTarget(nodes);
  // null means "nothing to do" — already at the top, already at the end.
  if (target === null) return ok;
  if ("error" in target) return fail(target.error);

  const plan = planMove(nodes, id, target);
  if (!plan.ok) return fail(plan.reason);

  const error = await applyPlan(supabase, plan.updates);
  if (error) return fail(error);

  await writeAudit(actor, {
    action,
    entity: "rule_nodes",
    entityId: id,
    after: { parent_id: target.parentId, index: target.index },
  });
  expire("rule_nodes", "rule_publications");
  revalidatePath("/admin/rules");
  return ok;
}

export async function moveRule(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const id = String(formData.get("id") ?? "");
    const direction = String(formData.get("direction") ?? "");
    if (!id || (direction !== "up" && direction !== "down"))
      return fail("Missing rule point or direction.");

    return performMove(
      id,
      (nodes) => {
        const node = nodes.find((candidate) => candidate.id === id);
        if (!node) return { error: "That rule point no longer exists." };

        const siblings = childrenOf(nodes, node.parentId);
        const index = siblings.findIndex((candidate) => candidate.id === id);
        const to = direction === "up" ? index - 1 : index + 1;
        if (to < 0 || to >= siblings.length) return null;

        return { parentId: node.parentId, index: to };
      },
      "rules.move",
    );
  });
}

/** Re-parent to the previous sibling, carrying the subtree down a level. */
export async function indentRule(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing rule point.");

    return performMove(
      id,
      (nodes) => {
        const node = nodes.find((candidate) => candidate.id === id);
        if (!node) return { error: "That rule point no longer exists." };

        const siblings = childrenOf(nodes, node.parentId);
        const index = siblings.findIndex((candidate) => candidate.id === id);
        if (index === 0)
          return { error: "There is no point above this one to nest it under." };

        const newParent = siblings[index - 1];
        return {
          parentId: newParent.id,
          index: childrenOf(nodes, newParent.id).length,
        };
      },
      "rules.indent",
    );
  });
}

/** Re-parent to the grandparent, landing directly after the old parent. */
export async function outdentRule(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing rule point.");

    return performMove(
      id,
      (nodes) => {
        const node = nodes.find((candidate) => candidate.id === id);
        if (!node) return { error: "That rule point no longer exists." };
        if (node.parentId === null)
          return { error: "This is already a top-level section." };

        const parent = nodes.find((candidate) => candidate.id === node.parentId);
        if (!parent) return { error: "That section no longer exists." };

        const uncles = childrenOf(nodes, parent.parentId);
        const parentIndex = uncles.findIndex((candidate) => candidate.id === parent.id);
        return { parentId: parent.parentId, index: parentIndex + 1 };
      },
      "rules.outdent",
    );
  });
}

/**
 * Drop a point somewhere else entirely — the drag-and-drop layer's action.
 *
 * The buttons above are not a fallback for this; this is the shorthand for
 * them. Both end up in the same planner, so a drag can do nothing a keyboard
 * cannot, and neither can produce a tree the other would reject.
 */
export async function moveRuleTo(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const id = String(formData.get("id") ?? "");
    const parentRaw = String(formData.get("parent_id") ?? "");
    const index = Number(formData.get("index") ?? 0);

    if (!id) return fail("Missing rule point.");
    if (!Number.isInteger(index) || index < 0) return fail("Missing position.");

    return performMove(
      id,
      () => ({ parentId: parentRaw === "" ? null : parentRaw, index }),
      "rules.drag",
    );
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
