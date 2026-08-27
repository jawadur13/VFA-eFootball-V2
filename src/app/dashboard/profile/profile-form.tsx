"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { updateOwnProfile } from "../actions";
import type { ManagerProfile } from "@/server/manager";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ImageUpload } from "@/components/admin/image-upload";

const initial: ActionResult = { error: null };

/**
 * A manager's own profile, edited by the manager.
 *
 * Every field here already existed and was already rendered on the public
 * `/managers/<id>` page — and every one of the fifteen was empty, because
 * filling them in needed an admin. This is the form that was missing, not the
 * data.
 *
 * The photograph goes straight to Storage from the browser, into
 * `media/managers/<their id>/`, which migration 0022 opened to them and to
 * nobody else's folder.
 */
export function ProfileForm({ manager }: { manager: ManagerProfile }) {
  const [state, action, pending] = useActionState(updateOwnProfile, initial);
  const wasPending = useRef(false);

  useEffect(() => {
    if (wasPending.current && !pending) {
      if (state.error) toast.error(state.error);
      else toast.success("Profile saved.");
    }
    wasPending.current = pending;
  }, [pending, state]);

  const socials = manager.socials ?? {};

  return (
    <form action={action} className="flex flex-col gap-5">
      <ImageUpload
        name="photo_url"
        folder="managers"
        ownerId={manager.id}
        defaultValue={manager.photoUrl}
        label="Photo"
      />

      <div className="flex flex-col gap-2">
        <Label htmlFor="nickname">Nickname</Label>
        <Input
          id="nickname"
          name="nickname"
          defaultValue={manager.nickname ?? ""}
          placeholder="What people call you"
          maxLength={40}
        />
        <p className="text-small text-fg-subtle">
          Shown beside your name. Your name itself is set by an admin, so the league calls
          everyone the same thing everywhere.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="bio">About you</Label>
        <Textarea
          id="bio"
          name="bio"
          rows={5}
          defaultValue={manager.bio ?? ""}
          placeholder="How you got here, how you play, anything worth knowing."
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-body font-medium text-fg">Links</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              ["twitter", "X / Twitter", "https://x.com/…"],
              ["youtube", "YouTube", "https://youtube.com/@…"],
              ["discord", "Discord", "username or invite"],
            ] as const
          ).map(([key, label, placeholder]) => (
            <div key={key} className="flex flex-col gap-2">
              <Label htmlFor={key}>{label}</Label>
              <Input
                id={key}
                name={key}
                defaultValue={socials[key] ?? ""}
                placeholder={placeholder}
              />
            </div>
          ))}
        </div>
      </fieldset>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save profile"}
        </Button>
        <span className="text-small text-fg-subtle">
          This is your public page — anyone can read it.
        </span>
      </div>
    </form>
  );
}
