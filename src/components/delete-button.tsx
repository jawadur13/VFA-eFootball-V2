"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";

type ActionResult = { error: string | null };
type DeleteAction = (
  prev: ActionResult,
  formData: FormData,
) => Promise<ActionResult>;

const initial: ActionResult = { error: null };

/**
 * Generic delete button with a confirmation dialog.
 * Pass a server action that reads `id` from FormData.
 */
export function DeleteButton({
  action,
  id,
  label,
  description,
  fields,
  confirmPhrase,
  successMessage,
}: {
  action: DeleteAction;
  id: string;
  label: string;
  description?: string;
  /** Extra hidden inputs the action needs (e.g. `slug`). */
  fields?: Record<string, string>;
  /** When set, Delete stays disabled until this is typed (case-insensitive). */
  confirmPhrase?: string;
  successMessage?: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [pending, startTransition] = useTransition();
  const phraseOk = !confirmPhrase || typed.trim().toUpperCase() === confirmPhrase.toUpperCase();

  function formAction(formData: FormData) {
    startTransition(async () => {
      const result = await action(initial, formData);
      if (result.error) setError(result.error);
      else {
        setError(null);
        setOpen(false);
        setTyped("");
        if (successMessage) toast.success(successMessage);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) {
          setTyped("");
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete ${label}`}
          className="text-fg-muted hover:text-danger"
        >
          <Trash2 className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {label}?</DialogTitle>
          <DialogDescription>
            {description ??
              "This action cannot be undone."}
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={id} />
          {Object.entries(fields ?? {}).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          {confirmPhrase ? (
            <label className="flex flex-col gap-1.5 text-body text-fg-body">
              <span>
                Type <strong className="text-fg">{confirmPhrase}</strong> to confirm
              </span>
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </label>
          ) : null}
          {error ? (
            <p className="text-body text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={pending || !phraseOk}>
              {pending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
