"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { updateTeamBranding } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Socials = { twitter?: string; youtube?: string; discord?: string };
type Team = {
  id: string;
  bio: string | null;
  logo_url: string | null;
  socials: Socials | null;
};

const initial: ActionResult = { error: null };

export function BrandingForm({ team }: { team: Team }) {
  const [state, action, pending] = useActionState(updateTeamBranding, initial);
  const wasPending = useRef(false);

  useEffect(() => {
    if (wasPending.current && !pending) {
      if (state.error) toast.error(state.error);
      else toast.success("Team branding saved.");
    }
    wasPending.current = pending;
  }, [pending, state]);

  const s = team.socials ?? {};

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="team_id" value={team.id} />

      <div className="flex flex-col gap-2">
        <Label htmlFor="bio">Team bio</Label>
        <Textarea
          id="bio"
          name="bio"
          defaultValue={team.bio ?? ""}
          rows={4}
          placeholder="Tell fans about your club…"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="logo_url">Logo URL</Label>
        <Input
          id="logo_url"
          name="logo_url"
          type="url"
          defaultValue={team.logo_url ?? ""}
          placeholder="https://…/logo.png"
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-medium text-fg">Socials</legend>
        <div className="flex flex-col gap-2">
          <Label htmlFor="twitter">Twitter / X</Label>
          <Input
            id="twitter"
            name="twitter"
            defaultValue={s.twitter ?? ""}
            placeholder="https://x.com/yourclub"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="youtube">YouTube</Label>
          <Input
            id="youtube"
            name="youtube"
            defaultValue={s.youtube ?? ""}
            placeholder="https://youtube.com/@yourclub"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="discord">Discord</Label>
          <Input
            id="discord"
            name="discord"
            defaultValue={s.discord ?? ""}
            placeholder="https://discord.gg/…"
          />
        </div>
      </fieldset>

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save branding"}
        </Button>
      </div>
    </form>
  );
}
