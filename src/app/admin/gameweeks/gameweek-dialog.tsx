"use client";

import { useId, useState, useTransition } from "react";
import { Plus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { createGameweek, updateGameweek } from "./actions";
import { toLeagueLocalInput } from "@/lib/league-time";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";

type Gameweek = {
  id: string;
  number: number;
  name: string | null;
  start_date: string;
  deadline: string;
  status: string;
};

const initial: ActionResult = { error: null };

export function GameweekDialog({ gameweek }: { gameweek?: Gameweek }) {
  const editing = Boolean(gameweek);
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(
    gameweek?.status === "completed" ? "completed" : "active",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const submit = editing ? updateGameweek : createGameweek;

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await submit(initial, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setError(null);
        setOpen(false);
        const label = `Gameweek ${String(formData.get("number") ?? "").trim()}`;
        toast.success(editing ? `${label} saved.` : `${label} created.`);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="ghost" size="sm" aria-label={`Edit Gameweek ${gameweek!.number}`}>
            <Pencil className="size-4" />
            Edit
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" />
            New Gameweek
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Gameweek" : "New Gameweek"}</DialogTitle>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          {editing ? <input type="hidden" name="id" value={gameweek!.id} /> : null}
          {editing ? <input type="hidden" name="status" value={status} /> : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="number">Number</Label>
              <Input
                id="number"
                name="number"
                type="number"
                min={1}
                defaultValue={gameweek?.number ?? ""}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">Label (optional)</Label>
              <Input
                id="name"
                name="name"
                defaultValue={gameweek?.name ?? ""}
                placeholder="Opening week"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="start_date">Start date</Label>
            <Input
              id="start_date"
              name="start_date"
              type="date"
              defaultValue={gameweek?.start_date ?? ""}
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="deadline">Deadline (Dhaka time)</Label>
            <Input
              id="deadline"
              name="deadline"
              type="datetime-local"
              defaultValue={gameweek ? toLeagueLocalInput(gameweek.deadline) : ""}
              required
            />
            <p className="text-small text-fg-subtle">
              Shown to everyone, but nothing is enforced — results can be entered at
              any time.
            </p>
          </div>

          {editing ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${uid}-status`}>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger id={`${uid}-status`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {error ? (
            <p className="text-body text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : editing ? "Save Gameweek" : "Create Gameweek"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
