"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Download, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { exportSeason, resetSeason, type ActionResult } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

const initial: ActionResult = { error: null };

export function ExportButton() {
  const [pending, startTransition] = useTransition();

  function handleExport() {
    startTransition(async () => {
      const result = await exportSeason();
      if (result.error || !result.data) {
        toast.error(result.error ?? "Export failed.");
        return;
      }
      const blob = new Blob([JSON.stringify(result.data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().slice(0, 10);
      const a = document.createElement("a");
      a.href = url;
      a.download = `vfa-season-export-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Season export downloaded.");
    });
  }

  return (
    <Button onClick={handleExport} disabled={pending}>
      <Download className="size-4" />
      {pending ? "Preparing…" : "Download export"}
    </Button>
  );
}

export function ResetButton() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(resetSeason, initial);
  const wasPending = useRef(false);

  useEffect(() => {
    if (wasPending.current && !pending) {
      if (state.error) toast.error(state.error);
      else {
        toast.success("Season reset. Competitions are back to draft.");
        setOpen(false);
      }
    }
    wasPending.current = pending;
  }, [pending, state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive">
          <TriangleAlert className="size-4" />
          Reset season
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset the season?</DialogTitle>
          <DialogDescription>
            This permanently deletes all competition data — matches, results,
            standings, brackets, groups, weekly deadlines, and player
            goals/assists — and returns every competition to draft. Teams,
            players, managers, and news are kept. This cannot be undone.
            Download an export first.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="confirm">
              Type <span className="font-mono font-semibold text-fg">RESET</span> to
              confirm
            </Label>
            <Input
              id="confirm"
              name="confirm"
              autoComplete="off"
              placeholder="RESET"
              required
            />
          </div>
          {state.error ? (
            <p className="text-sm text-danger" role="alert">
              {state.error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? "Resetting…" : "Reset season"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
