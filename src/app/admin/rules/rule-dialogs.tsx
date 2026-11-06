"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateRule } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { ruleLabel, type NumberedNode, type RuleStyle } from "@/lib/rulebook";
import { MarkdownEditor } from "@/components/editor/markdown-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const initial: ActionResult = { error: null };

const STYLE_LABEL: Record<RuleStyle, string> = {
  numbered: "Numbered",
  bullet: "Bullet",
  plain: "Plain paragraph",
};

export function EditDialog({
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
      <DialogContent className="sm:max-w-2xl">
        {node ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {node.number ? `Point ${node.number}` : "Rule point"}
              </DialogTitle>
              <DialogDescription>
                A heading, some text, or both — the number is derived from where this
                sits, so there is never one to type.
              </DialogDescription>
            </DialogHeader>

            <form action={action} className="flex flex-col gap-4">
              <input type="hidden" name="id" value={node.id} />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto]">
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
                <p className="text-body text-danger" role="alert">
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

export function DeleteDialog({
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
