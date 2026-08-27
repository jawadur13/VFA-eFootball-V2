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
 * The end of something, in place of a delete button.
 *
 * Clubs, players and managers are never deleted (D30) — an archived season has
 * to keep showing who played and who ran them. This takes them out of the
 * pickers without touching a single row of history.
 *
 * The database calls the state `retired` for all three, and for a player or a
 * manager that is exactly the right word: people retire. **A club does not.**
 * A club stops competing, and it can start again — VAR Team played three
 * straight seasons and then did not — so "Reinstate a retired club" describes
 * something that is not happening. Clubs say inactive.
 *
 * Only the wording differs. The stored value stays `retired` for all three,
 * which is why this is a lookup and not a migration.
 */
const WORDS = {
  retire: {
    end: "Retire",
    ending: "Retiring…",
    back: "Reinstate",
    ended: (label: string) => `${label} retired.`,
    returned: (label: string) => `${label} reinstated.`,
    question: (label: string) => `Retire ${label}?`,
    confirm: (noun: string) => `Retire ${noun}`,
  },
  deactivate: {
    end: "Make inactive",
    ending: "Saving…",
    back: "Make active",
    ended: (label: string) => `${label} is now inactive.`,
    returned: (label: string) => `${label} is active again.`,
    question: (label: string) => `Make ${label} inactive?`,
    confirm: () => "Make inactive",
  },
} as const;

export type StatusVocabulary = keyof typeof WORDS;

export function StatusToggle({
  action,
  id,
  label,
  retired,
  noun,
  words = "retire",
}: {
  action: StatusAction;
  id: string;
  label: string;
  retired: boolean;
  noun: string;
  /** `deactivate` for clubs, which do not retire. Everything else retires. */
  words?: StatusVocabulary;
}) {
  const say = WORDS[words];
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
        toast.success(status === "retired" ? say.ended(label) : say.returned(label));
        setOpen(false);
      }
    });
  }

  if (retired) {
    return (
      <Button
        variant="ghost"
        size="icon"
        aria-label={`${say.back} ${label}`}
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
          aria-label={`${say.end} ${label}`}
          className="text-fg-muted hover:text-danger"
        >
          <Archive className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{say.question(label)}</DialogTitle>
          <DialogDescription>
            {label} stops being offered when you build a new season, but every result,
            statistic and archived season keeps them exactly as they were. Reversible at
            any time.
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
            {pending ? say.ending : say.confirm(noun)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
