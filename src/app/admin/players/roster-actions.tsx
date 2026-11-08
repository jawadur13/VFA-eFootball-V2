"use client";

import { useState, useTransition } from "react";
import { UserMinus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { removePlayerFromSquad, deletePlayer } from "./actions";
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

/**
 * Two clearly different actions (D34):
 *
 *   Remove from squad — the normal one. Frees the shirt, keeps every goal and
 *   assist the player ever recorded, including in closed seasons.
 *
 *   Delete permanently — only works for a player with no statistics at all, and
 *   the database refuses the rest. It is here for the typo you just made.
 */
export function RosterActions({
  playerId,
  playerName,
}: {
  playerId: string;
  playerName: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(action: typeof removePlayerFromSquad, success: string) {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", playerId);
      const result = await action({ error: null }, formData);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(success);
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Remove ${playerName}`}
          className="text-fg-muted hover:text-danger"
        >
          <UserMinus className="size-4" />
          Remove
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{playerName}</DialogTitle>
          <DialogDescription>
            Removing from the squad keeps this player&apos;s record and every goal and
            assist they have scored. Deleting is only possible while they have no
            statistics at all.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <DialogClose asChild>
            <Button type="button" variant="ghost">
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() => run(deletePlayer, `${playerName} deleted.`)}
          >
            <Trash2 className="size-4" />
            Delete permanently
          </Button>
          <Button
            type="button"
            disabled={pending}
            onClick={() =>
              run(removePlayerFromSquad, `${playerName} removed from the squad.`)
            }
          >
            <UserMinus className="size-4" />
            {pending ? "Working…" : "Remove from squad"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
