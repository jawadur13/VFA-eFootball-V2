"use client";

import { useState, useTransition } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { publishRulebook } from "./actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/**
 * Publish the whole document at once (D24).
 *
 * Per-node publishing would leave the rulebook with gaps mid-edit, so the
 * button says plainly that everything currently in the draft goes live.
 */
export function PublishButton({ changes }: { changes: number }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function publish() {
    startTransition(async () => {
      const result = await publishRulebook();
      if (result.error) {
        setError(result.error);
      } else {
        setError(null);
        setOpen(false);
        toast.success("The rulebook is live.");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={changes === 0}>
          <Upload className="size-4" />
          Publish
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Publish the rulebook</DialogTitle>
          <DialogDescription>
            The draft as it stands — all of it — becomes what /rules shows.
            Nothing you have edited is visible to anyone until you do this, and
            every previous publication is kept.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p className="text-body text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button type="button" disabled={pending} onClick={publish}>
            {pending ? "Publishing…" : `Publish ${changes} change${changes === 1 ? "" : "s"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
