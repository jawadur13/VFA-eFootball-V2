"use client";

import { useState, useTransition } from "react";
import { Download, Plus, Play } from "lucide-react";
import { toast } from "sonner";
import { exportSeason, createSeason, activateSeason } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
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
} from "@/components/ui/dialog";
import { leagueToday } from "@/lib/league-time";

const initial: ActionResult = { error: null };

export function ExportButton({
  seasonId,
  seasonSlug,
}: {
  seasonId: string;
  seasonSlug: string;
}) {
  const [pending, startTransition] = useTransition();

  function handleExport() {
    startTransition(async () => {
      const result = await exportSeason(seasonId);
      if (result.error || !result.data) {
        toast.error(result.error ?? "Export failed.");
        return;
      }
      const blob = new Blob([JSON.stringify(result.data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `vfa-${seasonSlug}-${leagueToday()}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success("Season export downloaded.");
    });
  }

  return (
    <Button onClick={handleExport} variant="secondary" size="sm" disabled={pending}>
      <Download className="size-4" />
      {pending ? "Preparing…" : "Export"}
    </Button>
  );
}

export function ActivateButton({ seasonId }: { seasonId: string }) {
  const [pending, startTransition] = useTransition();

  function handleActivate() {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", seasonId);
      const result = await activateSeason(initial, formData);
      if (result.error) toast.error(result.error);
      else toast.success("Season activated.");
    });
  }

  return (
    <Button onClick={handleActivate} size="sm" disabled={pending}>
      <Play className="size-4" />
      {pending ? "Activating…" : "Activate"}
    </Button>
  );
}

export function NewSeasonDialog({ suggestedNumber }: { suggestedNumber: number }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await createSeason(initial, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setError(null);
        setOpen(false);
        toast.success("Season created with its four competitions.");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          New season
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New season</DialogTitle>
          <DialogDescription>
            Creates the season and its four competitions in draft. The number is
            explicit, so earlier seasons can be added later.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="number">Season number</Label>
            <Input
              id="number"
              name="number"
              type="number"
              min={1}
              defaultValue={suggestedNumber}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Name (optional)</Label>
            <Input id="name" name="name" placeholder="Season 10" />
          </div>
          {error ? (
            <p className="text-body text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Creating…" : "Create season"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
