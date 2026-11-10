"use client";

import { useId, useState, useTransition } from "react";
import { Plus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { createTeam, updateTeam } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ImageUpload } from "@/components/admin/image-upload";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";

type Team = {
  id: string;
  name: string;
  short_name: string;
  founded: string | null;
  bio: string | null;
  logo_url: string | null;
};

const initial: ActionResult = { error: null };

export function TeamDialog({ team }: { team?: Team }) {
  const editing = Boolean(team);
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const submit = editing ? updateTeam : createTeam;

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await submit(initial, formData);
      if (result.error) setError(result.error);
      else {
        setError(null);
        setOpen(false);
        const name = String(formData.get("name") ?? "").trim() || "Team";
        toast.success(editing ? `${name} saved.` : `${name} created.`);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="ghost" size="sm" aria-label={`Edit ${team!.name}`}>
            <Pencil className="size-4" />
            Edit
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" />
            New team
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit team" : "New team"}</DialogTitle>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          {editing ? (
            <input type="hidden" name="id" value={team!.id} />
          ) : null}

          <div
            className="flex flex-col gap-2"
            role="group"
            aria-labelledby={`${uid}-image`}
          >
            <Label asChild>
              <span id={`${uid}-image`}>Crest</span>
            </Label>
            <ImageUpload
              name="logo_url"
              folder="teams"
              ownerId={team?.id}
              defaultValue={team?.logo_url}
              label="Crest"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              name="name"
              defaultValue={team?.name}
              placeholder="Manchester Kings"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="short_name">Short name</Label>
            <Input
              id="short_name"
              name="short_name"
              defaultValue={team?.short_name}
              placeholder="MCK"
              maxLength={5}
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="founded">Founded (optional)</Label>
            <Input
              id="founded"
              name="founded"
              type="date"
              defaultValue={team?.founded ?? ""}
            />
          </div>

          {editing ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="bio">Bio (optional)</Label>
              <Textarea
                id="bio"
                name="bio"
                defaultValue={team?.bio ?? ""}
                rows={3}
              />
            </div>
          ) : null}

          {error ? (
            <p className="text-body text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : editing ? "Save changes" : "Create team"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
