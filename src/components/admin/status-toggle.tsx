"use client";

import { useState, useTransition } from "react";
import { Archive, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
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

type StatusAction = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

/**
 * Retire / reinstate, in place of a delete button.
 *
 * Clubs and managers are never deleted (D30) — an archived season has to keep
 * showing who played and who ran them. Retiring takes them out of every picker
 * without touching a single row of history.
 */
export function StatusToggle({
  action,
  id,
  label,
  retired,
  noun,
}: {
  action: StatusAction;
  id: string;
  label: string;
  retired: boolean;
  noun: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(status: "active" | "retired") {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", id);
      formData.set("status", status);
      const result = await action({ error: null }, formData);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(status === "retired" ? `${label} retired.` : `${label} reinstated.`);
        setOpen(false);
      }
    });
  }

  if (retired) {
    return (
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Reinstate ${label}`}
        disabled={pending}
        onClick={() => submit("active")}
      >
        <RotateCcw className="size-4" />
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Retire ${label}`}
          className="text-fg-muted hover:text-danger"
        >
          <Archive className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Retire {label}?</DialogTitle>
          <DialogDescription>
            {label} disappears from participant pickers and new selections, but every
            result, statistic and archived season keeps them exactly as they were.
            You can reinstate this {noun} at any time.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="ghost">
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() => submit("retired")}
          >
            {pending ? "Retiring…" : `Retire ${noun}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
