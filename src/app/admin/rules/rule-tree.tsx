"use client";

import { useCallback, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type Announcements, type DragEndEvent, type DragMoveEvent, type DragStartEvent } from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { GripVertical, Plus } from "lucide-react";
import { toast } from "sonner";
import { addRule, moveRuleTo, deleteRule } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { MAX_DEPTH, planMove, ruleLabel, subtreeOf, type NumberedNode, type RuleNode } from "@/lib/rulebook";
import { Button } from "@/components/ui/button";
import { EditDialog, DeleteDialog } from "./rule-dialogs";
import { SortableRow } from "./rule-row";

const initial: ActionResult = { error: null };
const COLLAPSED_KEY = "vfa.rules.collapsed";

/** One level of nesting, in pixels — the unit a horizontal drag is measured in. */
const INDENT = 24;



type Drop = { parentId: string | null; depth: number; index: number };

/** Fired on write, so every mounted tree stays in step with the stored set. */
const COLLAPSED_EVENT = "vfa:rules-collapsed";

function readCollapsed(): string {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) ?? "[]";
  } catch {
    // A blocked or full store is not worth failing the page over.
    return "[]";
  }
}

/**
 * Which points are collapsed — a per-person convenience, so it lives in the
 * browser rather than the database.
 *
 * `useSyncExternalStore` rather than an effect: localStorage is exactly the
 * "external system" it exists for, it cannot be read while rendering on the
 * server, and hydrating it in an effect would cost a second render on every
 * mount.
 */
function useCollapsed(): {
  collapsed: Set<string>;
  toggle: (id: string) => void;
  collapse: (id: string) => void;
} {
  const raw = useSyncExternalStore(
    (onChange) => {
      window.addEventListener(COLLAPSED_EVENT, onChange);
      window.addEventListener("storage", onChange);
      return () => {
        window.removeEventListener(COLLAPSED_EVENT, onChange);
        window.removeEventListener("storage", onChange);
      };
    },
    readCollapsed,
    // The server has no store, so nothing is collapsed in the first paint.
    () => "[]",
  );

  const collapsed = useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(raw);
      return new Set(Array.isArray(parsed) ? (parsed as string[]) : []);
    } catch {
      return new Set<string>();
    }
  }, [raw]);

  const write = useCallback((next: Set<string>) => {
    try {
      window.localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]));
    } catch {
      // Ignore — the tree still works, it just will not remember.
    }
    window.dispatchEvent(new Event(COLLAPSED_EVENT));
  }, []);

  const toggle = useCallback(
    (id: string) => {
      const next = new Set(collapsed);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      write(next);
    },
    [collapsed, write],
  );

  const collapse = useCallback(
    (id: string) => {
      if (collapsed.has(id)) return;
      write(new Set(collapsed).add(id));
    },
    [collapsed, write],
  );

  return { collapsed, toggle, collapse };
}

/** The tree as a list, skipping anything inside a collapsed point. */
function flattenVisible(tree: NumberedNode[], collapsed: Set<string>): NumberedNode[] {
  const out: NumberedNode[] = [];
  const visit = (nodes: NumberedNode[]) => {
    for (const node of nodes) {
      out.push(node);
      if (!collapsed.has(node.id)) visit(node.children);
    }
  };
  visit(tree);
  return out;
}

/**
 * Where a drag would land: which parent, at which index, at what depth.
 *
 * Vertical position picks the neighbours; the **horizontal** offset picks the
 * depth, clamped to what the neighbours allow — you cannot nest under a point
 * that is not directly above you, and you cannot outdent past the point below.
 */
function projectDrop(
  items: NumberedNode[],
  activeId: string,
  overId: string,
  offsetX: number,
): Drop | null {
  const activeIndex = items.findIndex((item) => item.id === activeId);
  const overIndex = items.findIndex((item) => item.id === overId);
  if (activeIndex === -1 || overIndex === -1) return null;

  const active = items[activeIndex];
  const moved = arrayMove(items, activeIndex, overIndex);
  const previous = moved[overIndex - 1];
  const next = moved[overIndex + 1];

  const wanted = active.depth + Math.round(offsetX / INDENT);
  const highest = previous ? previous.depth + 1 : 0;
  const lowest = next ? next.depth : 0;
  const depth = Math.min(MAX_DEPTH, Math.max(lowest, Math.min(wanted, highest)));

  let parentId: string | null = null;
  if (depth > 0 && previous) {
    if (depth === previous.depth) parentId = previous.parentId;
    else if (depth > previous.depth) parentId = previous.id;
    else {
      // Dropped shallower than the point above: inherit from the nearest
      // earlier point that already sits at this depth.
      parentId =
        moved
          .slice(0, overIndex)
          .reverse()
          .find((item) => item.depth === depth)?.parentId ?? null;
    }
  }

  const index = moved
    .slice(0, overIndex)
    .filter((item) => item.parentId === parentId && item.id !== activeId).length;

  return { parentId, depth, index };
}

/**
 * The rulebook tree editor (spec 08 §5).
 *
 * Dragging and the buttons are the same operation. Both work out a target and
 * hand it to `planMove`, so a drag can do nothing the keyboard cannot, and
 * neither can produce a tree the other would refuse. The buttons are not a
 * fallback — they are how this works on a phone and with a keyboard, which is
 * why they were built first and why they stay.
 *
 * Structure saves immediately; text saves when you press Save.
 */
export function RuleTree({
  tree,
  reorderable = true,
  rootMovable = true,
}: {
  tree: NumberedNode[];
  /**
   * False when the tree shown is one part of a larger book.
   *
   * Everything inside that part has all of its siblings on screen, so moving
   * within it is well defined. The part itself is not: its siblings are the
   * other parts, which are not rendered. So the top level keeps its edit and
   * delete controls and loses its position ones.
   */
  rootMovable?: boolean;
  /**
   * False while the tree is filtered. A move is defined against a point's
   * siblings, and a filtered tree is missing some of them — so the answer to
   * "move down" would differ between what the admin sees and what the planner
   * computes. Editing and deleting stay on: those act on one point by id.
   */
  reorderable?: boolean;
}) {
  const { collapsed, toggle, collapse } = useCollapsed();
  const [editing, setEditing] = useState<NumberedNode | null>(null);
  const [deleting, setDeleting] = useState<NumberedNode | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const [pending, startTransition] = useTransition();

  const flatNodes = useMemo(() => flattenVisible(tree, collapsed), [tree, collapsed]);

  /** The plain rows, for the planner — it does not care about numbering. */
  const asRuleNodes = useMemo<RuleNode[]>(
    () =>
      flattenVisible(tree, new Set()).map((node) => ({
        id: node.id,
        parentId: node.parentId,
        position: node.position,
        depth: node.depth,
        style: node.style,
        heading: node.heading,
        body: node.body,
      })),
    [tree],
  );

  /**
   * While dragging, a point's own descendants leave the list: you cannot drop
   * something inside itself, so it should not be a target either.
   */
  const dragItems = useMemo(() => {
    if (!activeId) return flatNodes;
    const inside = new Set(subtreeOf(asRuleNodes, activeId).map((n) => n.id));
    return flatNodes.filter((node) => !inside.has(node.id));
  }, [flatNodes, activeId, asRuleNodes]);

  const active = activeId ? (flatNodes.find((n) => n.id === activeId) ?? null) : null;

  const sensors = useSensors(
    // A few pixels of travel, so a click on a button is never read as a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function run(
    action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>,
    fields: Record<string, string>,
    success?: string,
  ) {
    startTransition(async () => {
      const formData = new FormData();
      for (const [key, value] of Object.entries(fields)) formData.set(key, value);
      const result = await action(initial, formData);
      if (result.error) toast.error(result.error);
      else if (success) toast.success(success);
    });
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
    setDrop(null);
    // Collapse the dragged point so its subtree travels as one block.
    collapse(String(event.active.id));
  }

  function onDragMove(event: DragMoveEvent) {
    if (!event.over) return setDrop(null);
    setDrop(
      projectDrop(
        dragItems,
        String(event.active.id),
        String(event.over.id),
        event.delta.x,
      ),
    );
  }

  function onDragEnd(event: DragEndEvent) {
    const id = String(event.active.id);
    const target = event.over
      ? projectDrop(dragItems, id, String(event.over.id), event.delta.x)
      : null;

    setActiveId(null);
    setDrop(null);
    if (!target) return;

    const node = asRuleNodes.find((candidate) => candidate.id === id);
    if (node && node.parentId === target.parentId && node.position === target.index) {
      return; // Dropped back where it started.
    }

    // The same check the server will make — refuse here so an impossible drop
    // says why instead of making a round trip to be told no.
    const plan = planMove(asRuleNodes, id, {
      parentId: target.parentId,
      index: target.index,
    });
    if (!plan.ok) {
      toast.error(plan.reason);
      return;
    }

    run(moveRuleTo, {
      id,
      parent_id: target.parentId ?? "",
      index: String(target.index),
    });
  }

  const announcements: Announcements = {
    onDragStart: ({ active: dragged }) =>
      `Picked up ${label(flatNodes, String(dragged.id))}. Use the arrow keys to move it, space to drop.`,
    onDragOver: () =>
      drop
        ? `Will drop at level ${drop.depth + 1}, position ${drop.index + 1}.`
        : undefined,
    onDragEnd: ({ active: dragged }) =>
      `Dropped ${label(flatNodes, String(dragged.id))}.`,
    onDragCancel: () => "Move cancelled.",
  };

  return (
    <>
      <p className="text-small text-fg-subtle">
        Drag a point by its handle to move it — sideways to change its level. Every move
        has a button too, which is what works on a phone and with a keyboard.
      </p>

      <DndContext
        sensors={reorderable ? sensors : []}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis]}
        accessibility={{ announcements }}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActiveId(null);
          setDrop(null);
        }}
      >
        <SortableContext
          items={dragItems.map((node) => node.id)}
          strategy={verticalListSortingStrategy}
        >
          <ul className="flex flex-col rounded-xl bg-bg-elev shadow-e1 p-2">
            {dragItems.map((node) => (
              <SortableRow
                reorderable={reorderable && (rootMovable || node.depth > 0)}
                key={node.id}
                node={node}
                siblings={siblingsIn(dragItems, node)}
                collapsed={collapsed.has(node.id)}
                childCount={node.children.length}
                pending={pending}
                dropDepth={activeId === node.id ? (drop?.depth ?? null) : null}
                onToggle={() => toggle(node.id)}
                onEdit={() => setEditing(node)}
                onDelete={() => setDeleting(node)}
                onRun={run}
              />
            ))}
          </ul>
        </SortableContext>

        {/* What the cursor carries, so the row itself can stay in place. */}
        <DragOverlay>
          {active ? (
            <div className="flex items-center gap-2 rounded-md border border-accent-blue bg-bg-elev px-3 py-1.5 text-body text-fg shadow-lg">
              <GripVertical className="size-4 text-fg-subtle" />
              <span className="tnum text-fg-muted">
                {active.number ?? (active.style === "bullet" ? "•" : "¶")}
              </span>
              <span className="max-w-80 truncate">{ruleLabel(active)}</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <div>
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={() => run(addRule, { parent_id: "" }, "Section added.")}
        >
          <Plus className="size-4" />
          Add a section
        </Button>
      </div>

      <EditDialog
        node={editing}
        onClose={() => setEditing(null)}
        onSaved={() => setEditing(null)}
      />

      <DeleteDialog
        node={deleting}
        pending={pending}
        onClose={() => setDeleting(null)}
        onConfirm={(node) => {
          run(deleteRule, { id: node.id }, "Point deleted.");
          setDeleting(null);
        }}
      />
    </>
  );
}

function label(nodes: NumberedNode[], id: string): string {
  const node = nodes.find((candidate) => candidate.id === id);
  return node ? `${node.number ?? "point"} ${ruleLabel(node)}` : "point";
}

/** The visible points sharing this one's parent, for the up/down buttons. */
function siblingsIn(items: NumberedNode[], node: NumberedNode): NumberedNode[] {
  return items.filter((item) => item.parentId === node.parentId);
}


