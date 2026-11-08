"use client";

import { useId, useState, useTransition } from "react";
import { Plus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { createPlayer, updatePlayer } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ImageUpload } from "@/components/admin/image-upload";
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
type Player = {
  id: string;
  team_id: string;
  name: string;
  position: string;
  jersey_no: number | null;
  photo_url: string | null;
};

const POSITIONS = ["GK", "DF", "MF", "FW"];
const initial: ActionResult = { error: null };

export function PlayerDialog({
  teams,
  player,
  defaultTeamId,
}: {
  teams: TeamOption[];
  player?: Player;
  defaultTeamId?: string;
}) {
  const editing = Boolean(player);
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const submit = editing ? updatePlayer : createPlayer;

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await submit(initial, formData);
      if (result.error) setError(result.error);
      else {
        setError(null);
        setOpen(false);
        const name = String(formData.get("name") ?? "").trim() || "Player";
        toast.success(editing ? `${name} saved.` : `${name} added.`);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="ghost" size="sm" aria-label={`Edit ${player!.name}`}>
            <Pencil className="size-4" />
            Edit
          </Button>
        ) : (
          <Button disabled={teams.length === 0}>
            <Plus className="size-4" />
            New player
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit player" : "New player"}</DialogTitle>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          {editing ? <input type="hidden" name="id" value={player!.id} /> : null}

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
              folder="players"
              ownerId={player?.id}
              defaultValue={player?.photo_url}
              label="Photo"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              name="name"
              defaultValue={player?.name}
              placeholder="Full name"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="team_id">Team</Label>
            <Select
              name="team_id"
              defaultValue={player?.team_id ?? defaultTeamId}
              required
            >
              <SelectTrigger id="team_id">
                <SelectValue placeholder="Select team" />
              </SelectTrigger>
              <SelectContent>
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="position">Position</Label>
              <Select name="position" defaultValue={player?.position} required>
                <SelectTrigger id="position">
                  <SelectValue placeholder="Pos" />
                </SelectTrigger>
                <SelectContent>
                  {POSITIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="jersey_no">Jersey</Label>
              <Input
                id="jersey_no"
                name="jersey_no"
                type="number"
                min={1}
                max={99}
                defaultValue={player?.jersey_no ?? ""}
              />
            </div>
          </div>

          {error ? (
            <p className="text-body text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : editing ? "Save changes" : "Create player"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
