"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { MAX_PRIORITY_MINUTES } from "@/lib/priority-time";
import { setPriorityMinutes } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/** One length for the whole season, so there is one place to change it. */
export function PriorityTimeDialog({ minutes }: { minutes: number }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await setPriorityMinutes({ error: null }, formData);
      setError(result.error);
      if (result.error) return;
      setOpen(false);
      toast.success("Priority time saved.");
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label="Edit priority time">
          <Pencil className="size-4" />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Priority time</DialogTitle>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="priority_minutes">Minutes before the deadline</Label>
            <Input
              id="priority_minutes"
              name="priority_minutes"
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_PRIORITY_MINUTES}
              step={1}
              defaultValue={minutes}
              aria-describedby="priority_minutes_help"
              required
            />
            <p id="priority_minutes_help" className="text-small text-fg-subtle">
              Applies to every Gameweek of the season. 0 turns it off. The site shows it, but enters no
              result by itself.
            </p>
          </div>

          {error ? (
            <p className="text-body text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save priority time"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
