"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { updateTeamBranding } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ImageUpload } from "@/components/admin/image-upload";
import { bioOverLimitMessage } from "@/lib/limits";
import { SocialFields } from "@/components/dashboard/social-fields";

type Team = {
  id: string;
  bio: string | null;
  logo_url: string | null;
  socials: Record<string, string> | null;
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
          aria-describedby="bio-limit"
          rows={4}
          placeholder="Tell fans about your club…"
        />
        {bioOverLimitMessage(team.bio) && (
          <p id="bio-limit" className="text-small text-danger">
            {bioOverLimitMessage(team.bio)}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label>Club crest</Label>
        {/* Storage RLS lets a manager write only to their own club's folder,
            so this is the same control the admin uses, safely. */}
        <ImageUpload
          name="logo_url"
          folder="teams"
          ownerId={team.id}
          defaultValue={team.logo_url}
          label="Crest"
        />
      </div>

      <SocialFields values={s} idPrefix="club" />

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save branding"}
        </Button>
      </div>
    </form>
  );
}
