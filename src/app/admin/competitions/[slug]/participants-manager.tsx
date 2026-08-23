"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import {
  addParticipant,
  removeParticipant,
} from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Team = { id: string; name: string };
type Participant = { id: string; team_id: string; team_name: string };

const initial: ActionResult = { error: null };

export function ParticipantsManager({
  competitionId,
  slug,
  participants,
  allTeams,
}: {
  competitionId: string;
  slug: string;
  participants: Participant[];
  allTeams: Team[];
}) {
  const enrolledIds = new Set(participants.map((p) => p.team_id));
  const available = allTeams.filter((t) => !enrolledIds.has(t.id));

  return (
    <div className="flex flex-col gap-4">
      <AddParticipant
        competitionId={competitionId}
        slug={slug}
        available={available}
      />

      {participants.length > 0 ? (
        <ul className="divide-y divide-border rounded-md border border-border">
          {participants.map((p) => (
            <li
              key={p.id}
              className="flex items-center justify-between px-3 py-2 text-body"
            >
              <span className="text-fg">{p.team_name}</span>
              <RemoveParticipant id={p.id} slug={slug} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body text-fg-muted">No participants yet.</p>
      )}
    </div>
  );
}

function AddParticipant({
  competitionId,
  slug,
  available,
}: {
  competitionId: string;
  slug: string;
  available: Team[];
}) {
  const [teamId, setTeamId] = useState("");
  const [pending, startTransition] = useTransition();

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await addParticipant(initial, formData);
      if (result.error) toast.error(result.error);
      else setTeamId("");
    });
  }

  return (
    <form action={action} className="flex items-end gap-2">
      <input type="hidden" name="competition_id" value={competitionId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="team_id" value={teamId} />
      <div className="flex-1">
        <Select value={teamId} onValueChange={setTeamId}>
          <SelectTrigger>
            <SelectValue placeholder="Add a participating team…" />
          </SelectTrigger>
          <SelectContent>
            {available.length > 0 ? (
              available.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))
            ) : (
              <div className="px-2 py-1.5 text-body text-fg-muted">
                All teams added
              </div>
            )}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={pending || !teamId}>
        {pending ? "Adding…" : "Add"}
      </Button>
    </form>
  );
}

function RemoveParticipant({ id, slug }: { id: string; slug: string }) {
  const [pending, startTransition] = useTransition();

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await removeParticipant(initial, formData);
      if (result.error) toast.error(result.error);
    });
  }

  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="slug" value={slug} />
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        disabled={pending}
        aria-label="Remove participant"
        className="text-fg-muted hover:text-danger"
      >
        <Trash2 className="size-4" />
      </Button>
    </form>
  );
}
