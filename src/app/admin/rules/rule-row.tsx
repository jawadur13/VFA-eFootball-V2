"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronRight, ArrowUp, ArrowDown, GripVertical, IndentIncrease, IndentDecrease, Plus, Pencil, Trash2, CornerDownRight } from "lucide-react";
import { addRule, moveRule, indentRule, outdentRule } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { MAX_DEPTH, ruleLabel, type NumberedNode } from "@/lib/rulebook";
import { MarkdownInline } from "@/components/markdown";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function SortableRow({
  node,
  reorderable,
  siblings,
  collapsed,
  childCount,
  pending,
  dropDepth,
  onToggle,
  onEdit,
  onDelete,
  onRun,
}: {
  node: NumberedNode;
  reorderable: boolean;
  siblings: NumberedNode[];
  collapsed: boolean;
  childCount: number;
  pending: boolean;
  /** Set while this row is being dragged: where it would land. */
  dropDepth: number | null;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRun: (
    action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>,
    fields: Record<string, string>,
    success?: string,
  ) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: node.id });

  const index = siblings.findIndex((sibling) => sibling.id === node.id);
  const marker = node.number ?? (node.style === "bullet" ? "•" : "¶");
  const depth = dropDepth ?? node.depth;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? "opacity-40" : undefined}
    >
      <div
        className="group flex flex-wrap items-start gap-2 rounded-md px-2 py-1.5 hover:bg-bg-hover"
        style={{ marginLeft: `${depth * 1.25}rem` }}
      >
        {reorderable ? (
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Move ${ruleLabel(node)}`}
            className="mt-0.5 cursor-grab touch-none p-2 text-fg-subtle opacity-100 transition-opacity pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing"
          >
            <GripVertical className="size-4" />
          </button>
        ) : (
          // Keeps the row's columns aligned with the unfiltered tree.
          <span className="mt-0.5 size-4" aria-hidden="true" />
        )}

        <button
          type="button"
          onClick={onToggle}
          disabled={childCount === 0}
          aria-label={collapsed ? "Expand" : "Collapse"}
          className="mt-0.5 text-fg-subtle disabled:opacity-0"
        >
          {collapsed ? (
            <ChevronRight className="size-4" />
          ) : (
            <ChevronDown className="size-4" />
          )}
        </button>

        <span className="tnum mt-0.5 min-w-8 shrink-0 text-body font-medium text-fg-muted">
          {marker}
        </span>

        <span className="min-w-40 flex-1 text-body text-fg-body">
          {node.heading ? (
            <span className="font-medium text-fg">{node.heading}</span>
          ) : null}
          {node.heading && node.body.trim() ? " — " : ""}
          {node.body.trim() ? <MarkdownInline source={node.body} /> : null}
          {!node.heading && !node.body.trim() ? (
            <span className="text-fg-subtle">Empty point</span>
          ) : null}
          {childCount > 0 && collapsed ? (
            <Badge variant="outline" className="ml-2">
              {childCount} inside
            </Badge>
          ) : null}
        </span>

        <span className="flex shrink-0 flex-wrap items-center gap-0.5 transition-opacity pointer-fine:opacity-60 pointer-fine:group-hover:opacity-100 focus-within:opacity-100">
          {reorderable ? (
            <>
              <IconButton
                label="Move up"
                disabled={pending || index === 0}
                onClick={() => onRun(moveRule, { id: node.id, direction: "up" })}
              >
                <ArrowUp className="size-4" />
              </IconButton>
              <IconButton
                label="Move down"
                disabled={pending || index === siblings.length - 1}
                onClick={() => onRun(moveRule, { id: node.id, direction: "down" })}
              >
                <ArrowDown className="size-4" />
              </IconButton>
              <IconButton
                label={
                  index === 0
                    ? "Nothing above to nest under"
                    : node.depth >= MAX_DEPTH
                      ? "Already at the deepest level"
                      : "Nest under the point above"
                }
                disabled={pending || index === 0 || node.depth >= MAX_DEPTH}
                onClick={() => onRun(indentRule, { id: node.id })}
              >
                <IndentIncrease className="size-4" />
              </IconButton>
              <IconButton
                label="Move out one level"
                disabled={pending || node.depth === 0}
                onClick={() => onRun(outdentRule, { id: node.id })}
              >
                <IndentDecrease className="size-4" />
              </IconButton>
              <IconButton
                label="Add a point below"
                disabled={pending}
                onClick={() =>
                  onRun(addRule, { parent_id: node.parentId ?? "", after_id: node.id })
                }
              >
                <Plus className="size-4" />
              </IconButton>
            </>
          ) : null}
          <IconButton
            label={
              node.depth >= MAX_DEPTH ? "Already at the deepest level" : "Add a sub-point"
            }
            disabled={pending || node.depth >= MAX_DEPTH}
            onClick={() => onRun(addRule, { parent_id: node.id })}
          >
            <CornerDownRight className="size-4" />
          </IconButton>
          <IconButton label="Edit" disabled={pending} onClick={onEdit}>
            <Pencil className="size-4" />
          </IconButton>
          <IconButton label="Delete" disabled={pending} onClick={onDelete} danger>
            <Trash2 className="size-4" />
          </IconButton>
        </span>
      </div>
    </li>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "rounded p-1 text-fg-muted transition-colors hover:bg-bg-elev hover:text-fg disabled:cursor-not-allowed disabled:opacity-30",
        danger && "hover:text-danger",
      )}
    >
      {children}
    </button>
  );
}

