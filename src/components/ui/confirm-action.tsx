"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { phraseMatches } from "@/lib/confirm-phrase";

type Result = { error: string | null };

export type ConfirmActionProps = {
  /** The element that opens the dialog (rendered via `DialogTrigger asChild`). */
  trigger: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  confirmLabel?: string;
  /** Label on the confirm button while `onConfirm` runs. Defaults to "Working…". */
  pendingLabel?: string;
  /** Destructive styling on the confirm button. Default true. */
  destructive?: boolean;
  /** When set, Confirm stays disabled until this is typed (case-insensitive, trimmed). */
  phrase?: string;
  onConfirm: () => Promise<Result>;
  successMessage?: string;
  undo?: { label?: string; run: () => Promise<Result> };
  /** Told when the dialog opens or closes, e.g. to capture what it is about. */
  onOpenChange?: (open: boolean) => void;
  /** A line shown above the buttons (a warning that something changed). */
  notice?: ReactNode;
  /** Keeps Confirm disabled, on top of `phrase` and the pending state. */
  confirmDisabled?: boolean;
  /** Extra controls inside the dialog's form, above the notice (e.g. a choice). */
  children?: ReactNode;
};

/**
 * A confirmation dialog for an action that changes data (spec X2). On success
 * it closes and toasts (with an Undo action when `undo` is given); on failure
 * the error is shown inline and the dialog stays open.
 */
export function ConfirmAction({
  trigger,
  title,
  body,
  confirmLabel = "Confirm",
  pendingLabel = "Working…",
  destructive = true,
  phrase,
  onConfirm,
  successMessage,
  undo,
  onOpenChange: notifyOpenChange,
  notice,
  confirmDisabled = false,
  children,
}: ConfirmActionProps) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputId = useId();
  const errorId = useId();
  const ok = phraseMatches(phrase, typed) && !confirmDisabled;

  function reset(next: boolean) {
    setOpen(next);
    notifyOpenChange?.(next);
    if (!next) {
      setTyped("");
      setError(null);
    }
  }

  /*
    While the action runs the dialog cannot be closed (Escape, overlay, X and
    Cancel are all ignored), so a result can never land on a dialog the user
    already dismissed: the error shows in the dialog that asked, and the
    success toast follows the dialog that confirmed.
  */
  function onOpenChange(next: boolean) {
    if (!next && pending) return;
    reset(next);
  }

  function confirm() {
    if (!ok || pending) return;
    setError(null);
    startTransition(async () => {
      let result: Result;
      try {
        result = await onConfirm();
      } catch {
        // A network failure or a thrown action: the server never answered.
        setError("Something went wrong. Nothing was changed.");
        return;
      }
      if (result.error) {
        setError(result.error);
        return;
      }
      reset(false);
      if (successMessage || undo) {
        toast.success(successMessage ?? "Done", {
          action: undo
            ? {
                label: undo.label ?? "Undo",
                onClick: () => {
                  void undo.run().then(
                    (r) => {
                      if (r.error) toast.error(r.error);
                    },
                    () => toast.error("Couldn't undo. Something went wrong."),
                  );
                },
              }
            : undefined,
        });
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {/* Always render a description so Radix does not warn; empty when no body. */}
          <DialogDescription className={body ? undefined : "sr-only"}>
            {body ?? "Confirm this action."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            confirm();
          }}
        >
          {phrase ? (
            <div className="flex flex-col gap-1.5 text-body text-fg-body">
              <label htmlFor={inputId}>
                Type <strong className="text-fg">{phrase}</strong> to confirm
              </label>
              <Input
                id={inputId}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-describedby={error ? errorId : undefined}
              />
            </div>
          ) : null}
          {children}
          {notice ? (
            <p className="text-body text-warning" role="alert">
              {notice}
            </p>
          ) : null}
          {error ? (
            <p id={errorId} className="text-body text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={pending}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant={destructive ? "destructive" : "default"}
              disabled={pending || !ok}
              aria-busy={pending || undefined}
            >
              {pending ? pendingLabel : confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
