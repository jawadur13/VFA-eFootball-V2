"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { createFriendly, type CreateResult } from "./actions";

type Option = { id: string; name: string };

const SELECT =
  "min-h-11 w-full rounded-md border border-input bg-bg px-3 text-body text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** A new friendly: season, two clubs, and the date if it is known. Opens the friendly once made. */
export function NewFriendlyForm({ seasons, defaultSeason, clubs }: { seasons: Option[]; defaultSeason: string; clubs: Option[] }) {
  const [state, action, pending] = useActionState<CreateResult, FormData>(createFriendly, { error: null });
  const router = useRouter();
  useEffect(() => {
    if (state.id) router.push(`/admin/friendlies/${state.id}`);
  }, [state.id, router]);

  return (
    <form action={action} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nf-season">Season</Label>
        <select id="nf-season" name="season_id" defaultValue={defaultSeason} className={SELECT}>
          {seasons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nf-home">Home club</Label>
        <select id="nf-home" name="home_team_id" defaultValue="" className={SELECT} required>
          <option value="" disabled>Choose a club…</option>
          {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nf-away">Away club</Label>
        <select id="nf-away" name="away_team_id" defaultValue="" className={SELECT} required>
          <option value="" disabled>Choose a club…</option>
          {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nf-kickoff">Date and time (optional)</Label>
        <input id="nf-kickoff" name="kickoff" type="datetime-local" className={SELECT} />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
        <Button type="submit" disabled={pending}>{pending ? "Adding…" : "Add friendly"}</Button>
        <span className="text-small text-fg-subtle">Bangladesh time. You can enter the result once it is added.</span>
        {state.error ? <p role="alert" className="text-small text-danger">{state.error}</p> : null}
      </div>
    </form>
  );
}
