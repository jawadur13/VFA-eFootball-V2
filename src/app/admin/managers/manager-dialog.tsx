"use client";

import { useId, useState, useTransition } from "react";
import { Plus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { createManager, updateManager } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ImageUpload } from "@/components/admin/image-upload";
import { Textarea } from "@/components/ui/textarea";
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

type TeamOption = { id: string; name: string; status?: string };
type Manager = {
  id: string;
  name: string;
  nickname: string | null;
  bio: string | null;
  team_id: string | null;
  photo_url: string | null;
};

const NO_TEAM = "__none__";
const initial: ActionResult = { error: null };

export function ManagerDialog({
  teams,
  manager,
}: {
  teams: TeamOption[];
  manager?: Manager;
}) {
  const editing = Boolean(manager);
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const submit = editing ? updateManager : createManager;

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await submit(initial, formData);
      if (result.error) setError(result.error);
      else {
        setError(null);
        setOpen(false);
        const name = String(formData.get("name") ?? "").trim() || "Manager";
        toast.success(editing ? `${name} saved.` : `${name} created.`);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="ghost" size="sm" aria-label={`Edit ${manager!.name}`}>
            <Pencil className="size-4" />
            Edit
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" />
            New manager
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit manager" : "New manager"}</DialogTitle>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          {editing ? <input type="hidden" name="id" value={manager!.id} /> : null}

          <div
            className="flex flex-col gap-2"
            role="group"
            aria-labelledby={`${uid}-image`}
          >
            <Label asChild>
              <span id={`${uid}-image`}>Photo</span>
            </Label>
            <ImageUpload
              name="photo_url"
              folder="managers"
              ownerId={manager?.id}
              defaultValue={manager?.photo_url}
              label="Photo"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              name="name"
              defaultValue={manager?.name}
              placeholder="Jane Doe"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="nickname">Nickname (optional)</Label>
            <Input
              id="nickname"
              name="nickname"
              defaultValue={manager?.nickname ?? ""}
              placeholder="Gaffer"
            />
          </div>

          {!editing ? (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">Login email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="manager@example.com"
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  name="password"
                  type="text"
                  placeholder="At least 8 characters"
                  minLength={8}
                  required
                />
                <p className="text-small text-fg-muted">
                  Share these credentials with the manager so they can sign in.
                </p>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Reset password (optional)</Label>
              <Input
                id="password"
                name="password"
                type="text"
                placeholder="Leave blank to keep current"
                minLength={8}
              />
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="team_id">Team</Label>
            <Select name="team_id" defaultValue={manager?.team_id ?? NO_TEAM}>
              <SelectTrigger id="team_id">
                <SelectValue placeholder="No team" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_TEAM}>No team</SelectItem>
                {teams.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {/*
                      An inactive club still has a squad and someone running it,
                      so it stays pickable — but it should never be picked by
                      accident.
                    */}
                    {t.status === "retired" ? `${t.name} (inactive)` : t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {editing ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="bio">Bio (optional)</Label>
              <Textarea id="bio" name="bio" defaultValue={manager?.bio ?? ""} rows={3} />
            </div>
          ) : null}

          {error ? (
            <p className="text-body text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : editing ? "Save changes" : "Create manager"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
