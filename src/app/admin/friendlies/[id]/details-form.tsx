"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ConfirmAction } from "@/components/ui/confirm-action";
import type { ActionResult } from "@/server/admin/shared";
import { deleteFriendly, updateFriendlyDetails } from "../actions";

type Option = { id: string; name: string };
const FIELD =
  "min-h-11 w-full rounded-md border border-input bg-bg px-3 text-body text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** The clubs, the date and a short note; and deleting the friendly. */
export function FriendlyDetailsForm({
  id, homeId, awayId, kickoff, note, clubs, canDelete,
}: {
  id: string; homeId: string; awayId: string; kickoff: string; note: string; clubs: Option[]; canDelete: boolean;
}) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(updateFriendlyDetails, { error: null });
  const router = useRouter();
  return (
    <form action={action} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="fd-home">Home club</Label>
        <select id="fd-home" name="home_team_id" defaultValue={homeId} className={FIELD}>
          {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="fd-away">Away club</Label>
        <select id="fd-away" name="away_team_id" defaultValue={awayId} className={FIELD}>
          {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="fd-kickoff">Date and time (Bangladesh)</Label>
        <input id="fd-kickoff" name="kickoff" type="datetime-local" defaultValue={kickoff} className={FIELD} />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
        <Label htmlFor="fd-note">Note (optional, shown on the match page)</Label>
        <input id="fd-note" name="note" maxLength={280} defaultValue={note} className={FIELD} />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save details"}</Button>
        {state.error ? <p role="alert" className="text-small text-danger">{state.error}</p> : null}
        {canDelete ? (
          <ConfirmAction
            trigger={<Button type="button" variant="ghost" className="ml-auto text-danger">Delete friendly</Button>}
            title="Delete this friendly?"
            body="Its score, scorers and player of the match go with it. This cannot be undone."
            confirmLabel="Delete friendly"
            pendingLabel="Deleting…"
            successMessage="Friendly deleted"
            onConfirm={async () => {
              const r = await deleteFriendly(id);
              if (!r.error) router.push("/admin/friendlies");
              return r;
            }}
          />
        ) : null}
      </div>
    </form>
  );
}
