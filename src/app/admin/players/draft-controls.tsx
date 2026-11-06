"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { Users, TriangleAlert } from "lucide-react";
import { releaseAllSquads } from "./actions";
import { mergePlayers } from "./merge-actions";
import type { ActionResult } from "@/server/admin/shared";
import { PlayerPicker } from "@/components/admin/player-picker";
import type { SearchResult } from "./search-actions";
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

const initial: ActionResult = { error: null };

/**
 * Release every squad, for the start of a season.
 *
 * The whole league at once, so the confirmation is a word typed rather than a
 * button pressed — and the sentence above it says what survives, because the
 * fear this dialog has to answer is "am I about to lose everything".
 */
export function ReleaseAllDialog({ signed }: { signed: number }) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Users className="size-4" aria-hidden />
          Release all squads
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Release every squad</DialogTitle>
        </DialogHeader>

        <form
          action={(formData) => {
            startTransition(async () => {
              const result = await releaseAllSquads(initial, formData);
              if (result.error) toast.error(result.error);
              else {
                toast.success("Every squad released.");
                setOpen(false);
              }
            });
          }}
          className="flex flex-col gap-4"
        >
          <p className="text-body text-fg-body">
            This releases <strong>{signed}</strong> players from their clubs. They become
            free agents — every goal, every season and every award they have is kept, and
            the draft can sign them again.
          </p>
          <p className="text-small text-fg-subtle">
            Nothing is deleted. Past seasons are untouched.
          </p>

          <div className="flex flex-col gap-1">
            <Label htmlFor={`${uid}-confirm`} className="text-small">Type RELEASE to confirm</Label>
            <Input id={`${uid}-confirm`} name="confirm" autoComplete="off" placeholder="RELEASE" />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              Release {signed} players
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Merge one player into another.
 *
 * Suggestions are on the page; this is where a person decides. Both sides are
 * chosen by search, because picking the wrong pair here costs a career.
 */
export function MergeDialog({
  preset,
}: {
  preset?: { keep: { id: string; name: string }; merge: { id: string; name: string } };
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [keep, setKeep] = useState<{ id: string; name: string } | null>(
    preset?.keep ?? null,
  );
  const [merge, setMerge] = useState<{ id: string; name: string } | null>(
    preset?.merge ?? null,
  );
  const [pending, startTransition] = useTransition();

  function submit() {
    if (!keep || !merge) return;
    const form = new FormData();
    form.set("keep_id", keep.id);
    form.set("merge_id", merge.id);
    startTransition(async () => {
      const result = await mergePlayers(initial, form);
      if (result.error) toast.error(result.error);
      else {
        toast.success(`${merge.name} merged into ${keep.name}.`);
        setOpen(false);
        setKeep(null);
        setMerge(null);
      }
    });
  }

  const pick =
    (set: (value: { id: string; name: string }) => void) => (p: SearchResult) =>
      set({ id: p.id, name: p.name });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={preset ? "outline" : "ghost"} size={preset ? "sm" : "default"}>
          Merge{preset ? "" : " duplicates"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Merge two players into one</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <p className="text-small text-fg-muted">
            Everything the second player has — matches, goals, squads, awards — moves to
            the first, and the second is deleted. Nothing is lost, and the totals still
            add up afterwards.
          </p>

          <div className="flex flex-col gap-1">
            <Label htmlFor={`${uid}-keep`} className="text-small">Keep this player</Label>
            {keep ? (
              <span className="flex items-center gap-2 text-body text-fg">
                {keep.name}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setKeep(null)}
                >
                  change
                </Button>
              </span>
            ) : (
              <PlayerPicker id={`${uid}-keep`} onPick={pick(setKeep)} placeholder="Search…" />
            )}
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor={`${uid}-merge`} className="text-small">Merge this one into it</Label>
            {merge ? (
              <span className="flex items-center gap-2 text-body text-fg">
                {merge.name}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setMerge(null)}
                >
                  change
                </Button>
              </span>
            ) : (
              <PlayerPicker id={`${uid}-merge`} onPick={pick(setMerge)} placeholder="Search…" />
            )}
          </div>

          {keep && merge && keep.id === merge.id ? (
            <span className="flex items-center gap-2 text-small text-warning">
              <TriangleAlert className="size-4 shrink-0" aria-hidden />
              That is the same player twice.
            </span>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={submit}
            disabled={pending || !keep || !merge || keep.id === merge.id}
          >
            Merge
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
