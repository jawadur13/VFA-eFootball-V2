"use client";

import { useTransition } from "react";
import { ShieldCheck, ShieldMinus } from "lucide-react";
import { toast } from "sonner";
import { setSuperAdmin } from "./actions";
import { Button } from "@/components/ui/button";

/**
 * Owner-only promotion. A super admin holds every permission implicitly,
 * including closing a season, so it is a deliberate act rather than a tick on
 * the permissions grid (D35).
 */
export function SuperAdminToggle({
  profileId,
  name,
  isSuperAdmin,
}: {
  profileId: string;
  name: string;
  isSuperAdmin: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function submit() {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("profile_id", profileId);
      formData.set("super", String(!isSuperAdmin));
      const result = await setSuperAdmin({ error: null }, formData);
      if (result.error) toast.error(result.error);
      else
        toast.success(
          isSuperAdmin ? `${name} is no longer a super admin.` : `${name} is now a super admin.`,
        );
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={submit}
      title={
        isSuperAdmin
          ? "Demote to a normal admin with explicit permissions"
          : "Grant every permission, including closing a season"
      }
    >
      {isSuperAdmin ? (
        <ShieldMinus className="size-4" />
      ) : (
        <ShieldCheck className="size-4" />
      )}
      {isSuperAdmin ? "Demote" : "Make super admin"}
    </Button>
  );
}
