"use client";

import { updateOwnProfile } from "../actions";
import type { ManagerProfile } from "@/server/manager";
import { useToastAction } from "@/components/admin/use-toast-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ImageUpload } from "@/components/admin/image-upload";
import { BioField } from "@/components/dashboard/bio-field";
import { SocialFields } from "@/components/dashboard/social-fields";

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
  // Toasts the outcome: the success line, or the error (the form has no inline error).
  const [action, pending] = useToastAction(updateOwnProfile, "Profile saved.");

  const socials = manager.socials ?? {};

  return (
    <form action={action} className="flex flex-col gap-5">
      <ImageUpload
        name="photo_url"
        folder="managers"
        ownerId={manager.id}
        defaultValue={manager.photoUrl}
        label="Photo"
        allowAddress={false}
        readyNotice="New photo ready — press Save profile to publish it."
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

      <BioField
        id="bio"
        label="About you"
        rows={5}
        defaultValue={manager.bio}
        placeholder="How you got here, how you play, anything worth knowing."
      />

      <SocialFields values={socials} idPrefix="me" />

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
