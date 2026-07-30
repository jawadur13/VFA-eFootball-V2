"use client";

import { useState, useTransition } from "react";
import { Plus, Pencil } from "lucide-react";
import { createWeek, updateWeek, type ActionResult } from "./actions";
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

type Week = {
  id: string;
  number: number;
  name: string | null;
  start_date: string;
  deadline: string;
  status: string;
};

const initial: ActionResult = { error: null };

// datetime-local wants "YYYY-MM-DDTHH:mm"; trim the ISO string.
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function WeekDialog({ week }: { week?: Week }) {
  const editing = Boolean(week);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(week?.status === "completed" ? "completed" : "open");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const submit = editing ? updateWeek : createWeek;

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await submit(initial, formData);
      if (result.error) setError(result.error);
      else {
        setError(null);
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="ghost" size="icon" aria-label="Edit week">
            <Pencil className="size-4" />
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" />
            New week
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Gameweek" : "New Gameweek"}</DialogTitle>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          {editing ? <input type="hidden" name="id" value={week!.id} /> : null}
          {editing ? <input type="hidden" name="status" value={status} /> : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="number">Number</Label>
              <Input
                id="number"
                name="number"
                type="number"
                min={1}
                defaultValue={week?.number ?? 1}
                required
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="name">Name (optional)</Label>
              <Input
                id="name"
                name="name"
                defaultValue={week?.name ?? ""}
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
              defaultValue={week?.start_date ?? ""}
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="deadline">Deadline</Label>
            <Input
              id="deadline"
              name="deadline"
              type="datetime-local"
              defaultValue={week ? toLocalInput(week.deadline) : ""}
              required
            />
          </div>

          {editing ? (
            <div className="flex flex-col gap-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">Active</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : editing ? "Save changes" : "Create week"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
