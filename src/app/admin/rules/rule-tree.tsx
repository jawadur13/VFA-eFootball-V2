"use client";

import { useEffect, useState, useTransition } from "react";
import {
  ChevronDown,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  IndentIncrease,
  IndentDecrease,
  Plus,
  Pencil,
  Trash2,
  CornerDownRight,
} from "lucide-react";
import { toast } from "sonner";
import {
  addRule,
  updateRule,
  moveRule,
  indentRule,
  outdentRule,
  deleteRule,
} from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { MAX_DEPTH, ruleLabel, type NumberedNode, type RuleStyle } from "@/lib/rulebook";
import { MarkdownEditor } from "@/components/editor/markdown-editor";
import { MarkdownInline } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const initial: ActionResult = { error: null };
const COLLAPSED_KEY = "vfa.rules.collapsed";

const STYLE_LABEL: Record<RuleStyle, string> = {
  numbered: "Numbered",
  bullet: "Bullet",
  plain: "Plain paragraph",
};

/**
 * The rulebook tree editor (spec 08 §5).
 *
 * Every structural move is a button, not a drag: that is what makes the feature
 * usable on a phone and with a keyboard, and it is the layer drag-and-drop
 * would sit on top of rather than replace. Structure saves immediately; text
 * saves when you press Save.
 */
export function RuleTree({ tree }: { tree: NumberedNode[] }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<NumberedNode | null>(null);
  const [deleting, setDeleting] = useState<NumberedNode | null>(null);
  const [pending, startTransition] = useTransition();

  // Collapsed state is a per-person convenience, so it lives in the browser.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(COLLAPSED_KEY);
      if (stored) setCollapsed(new Set(JSON.parse(stored) as string[]));
    } catch {
      // A blocked or full store is not worth failing the page over.
    }
  }, []);

  function toggle(id: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        window.localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]));
      } catch {
        // Ignore — the tree still works, it just will not remember.
      }
      return next;
    });
  }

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

  function Row({ node, siblings }: { node: NumberedNode; siblings: NumberedNode[] }) {
    const index = siblings.findIndex((s) => s.id === node.id);
    const isCollapsed = collapsed.has(node.id);
    const marker = node.number ?? (node.style === "bullet" ? "•" : "¶");

    return (
      <li>
        <div
          className="group flex flex-wrap items-start gap-2 rounded-md px-2 py-1.5 hover:bg-bg-hover"
          style={{ marginLeft: `${node.depth * 1.25}rem` }}
        >
          <button
            type="button"
            onClick={() => toggle(node.id)}
            disabled={node.children.length === 0}
            aria-label={isCollapsed ? "Expand" : "Collapse"}
            className="mt-0.5 text-fg-subtle disabled:opacity-0"
          >
            {isCollapsed ? (
              <ChevronRight className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </button>

          <span className="tnum mt-0.5 min-w-8 shrink-0 text-sm font-medium text-fg-muted">
            {marker}
          </span>

          <span className="min-w-40 flex-1 text-sm text-fg-body">
            {node.heading ? (
              <span className="font-medium text-fg">{node.heading}</span>
            ) : null}
            {node.heading && node.body.trim() ? " — " : ""}
            {node.body.trim() ? <MarkdownInline source={node.body} /> : null}
            {!node.heading && !node.body.trim() ? (
              <span className="text-fg-subtle">Empty point</span>
            ) : null}
            {node.children.length > 0 && isCollapsed ? (
              <Badge variant="outline" className="ml-2">
                {node.children.length} inside
              </Badge>
            ) : null}
          </span>

          <span className="flex shrink-0 flex-wrap items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <IconButton
              label="Move up"
              disabled={pending || index === 0}
              onClick={() => run(moveRule, { id: node.id, direction: "up" })}
            >
              <ArrowUp className="size-4" />
            </IconButton>
            <IconButton
              label="Move down"
              disabled={pending || index === siblings.length - 1}
              onClick={() => run(moveRule, { id: node.id, direction: "down" })}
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
              onClick={() => run(indentRule, { id: node.id })}
            >
              <IndentIncrease className="size-4" />
            </IconButton>
            <IconButton
              label="Move out one level"
              disabled={pending || node.depth === 0}
              onClick={() => run(outdentRule, { id: node.id })}
            >
              <IndentDecrease className="size-4" />
            </IconButton>
            <IconButton
              label="Add a point below"
              disabled={pending}
              onClick={() =>
                run(addRule, { parent_id: node.parentId ?? "", after_id: node.id })
              }
            >
              <Plus className="size-4" />
            </IconButton>
            <IconButton
              label={
                node.depth >= MAX_DEPTH ? "Already at the deepest level" : "Add a sub-point"
              }
              disabled={pending || node.depth >= MAX_DEPTH}
              onClick={() => run(addRule, { parent_id: node.id })}
            >
              <CornerDownRight className="size-4" />
            </IconButton>
            <IconButton label="Edit" disabled={pending} onClick={() => setEditing(node)}>
              <Pencil className="size-4" />
            </IconButton>
            <IconButton
              label="Delete"
              disabled={pending}
              onClick={() => setDeleting(node)}
              danger
            >
              <Trash2 className="size-4" />
            </IconButton>
          </span>
        </div>

        {node.children.length > 0 && !isCollapsed ? (
          <ul className="flex flex-col">
            {node.children.map((child) => (
              <Row key={child.id} node={child} siblings={node.children} />
            ))}
          </ul>
        ) : null}
      </li>
    );
  }

  return (
    <>
      <ul className="flex flex-col rounded-lg border border-border bg-bg-elev p-2">
        {tree.map((node) => (
          <Row key={node.id} node={node} siblings={tree} />
        ))}
      </ul>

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

function EditDialog({
  node,
  onClose,
  onSaved,
}: {
  node: NumberedNode | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await updateRule(initial, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setError(null);
        toast.success("Rule point saved.");
        onSaved();
      }
    });
  }

  return (
    <Dialog
      open={node !== null}
      onOpenChange={(open) => {
        if (!open) {
          setError(null);
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {node ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {node.number ? `Point ${node.number}` : "Rule point"}
              </DialogTitle>
              <DialogDescription>
                A heading, some text, or both — the number is derived from where
                this sits, so there is never one to type.
              </DialogDescription>
            </DialogHeader>

            <form action={action} className="flex flex-col gap-4">
              <input type="hidden" name="id" value={node.id} />

              <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="rule-heading">Heading (optional)</Label>
                  <Input
                    id="rule-heading"
                    name="heading"
                    defaultValue={node.heading ?? ""}
                    placeholder="Season structure"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="rule-style">Style</Label>
                  <Select name="style" defaultValue={node.style}>
                    <SelectTrigger id="rule-style" className="w-full sm:w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(STYLE_LABEL) as RuleStyle[]).map((style) => (
                        <SelectItem key={style} value={style}>
                          {STYLE_LABEL[style]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="rule-body">Text</Label>
                <MarkdownEditor
                  id="rule-body"
                  name="body"
                  defaultValue={node.body}
                  rows={5}
                  placeholder="Results must be submitted before the Gameweek deadline…"
                />
              </div>

              {error ? (
                <p className="text-sm text-danger" role="alert">
                  {error}
                </p>
              ) : null}

              <DialogFooter>
                <Button type="submit" disabled={pending}>
                  {pending ? "Saving…" : "Save"}
                </Button>
              </DialogFooter>
            </form>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({
  node,
  pending,
  onClose,
  onConfirm,
}: {
  node: NumberedNode | null;
  pending: boolean;
  onClose: () => void;
  onConfirm: (node: NumberedNode) => void;
}) {
  const inside = node ? countTree(node) - 1 : 0;

  return (
    <Dialog open={node !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent>
        {node ? (
          <>
            <DialogHeader>
              <DialogTitle>Delete {node.number ?? "this point"}?</DialogTitle>
              <DialogDescription>
                {inside > 0
                  ? `“${ruleLabel(node)}” and its ${inside} sub-point${inside === 1 ? "" : "s"} will be removed together.`
                  : `“${ruleLabel(node)}” will be removed.`}{" "}
                Everything after it renumbers automatically.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="destructive"
                disabled={pending}
                onClick={() => onConfirm(node)}
              >
                Delete
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function countTree(node: NumberedNode): number {
  return 1 + node.children.reduce((sum, child) => sum + countTree(child), 0);
}
