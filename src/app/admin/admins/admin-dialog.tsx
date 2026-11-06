"use client";

import { useId, useState, useTransition } from "react";
import { Plus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { createAdmin, updateAdminCapabilities } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import type { AdminCapability } from "@/server/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PasswordInput } from "@/components/ui/password-input";

const initial: ActionResult = { error: null };

type Admin = {
  id: string;
  name: string;
  capabilities: AdminCapability[];
};

/**
 * Named bundles, so the common cases are one click. They are UI only — the
 * database stores the individual capabilities, so tweaking one person's access
 * never changes anybody else's.
 */
const PRESETS: { label: string; capabilities: AdminCapability[] }[] = [
  {
    label: "Competition operator",
    capabilities: [
      "competitions.manage",
      "fixtures.manage",
      "results.enter",
      "gameweeks.manage",
      "standings.resolve",
    ],
  },
  { label: "Results only", capabilities: ["results.enter"] },
  { label: "Editor", capabilities: ["news.manage", "rules.manage"] },
  {
    label: "Squad admin",
    capabilities: ["teams.manage", "players.manage", "managers.manage"],
  },
];

export function AdminDialog({
  admin,
  grantable,
  labels,
}: {
  admin?: Admin;
  grantable: AdminCapability[];
  labels: Record<string, string>;
}) {
  const editing = Boolean(admin);
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<AdminCapability[]>(admin?.capabilities ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle(capability: AdminCapability) {
    setSelected((current) =>
      current.includes(capability)
        ? current.filter((c) => c !== capability)
        : [...current, capability],
    );
  }

  function action(formData: FormData) {
    startTransition(async () => {
      const submit = editing ? updateAdminCapabilities : createAdmin;
      const result = await submit(initial, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setError(null);
        setOpen(false);
        toast.success(editing ? "Permissions updated." : "Admin account created.");
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setSelected(admin?.capabilities ?? []);
      }}
    >
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="ghost" size="icon" aria-label={`Edit ${admin!.name}`}>
            <Pencil className="size-4" />
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" />
            New admin
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? admin!.name : "New admin"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Change what this admin can reach. The database enforces the same list, so a revoked permission stops working immediately."
              : "Creates a login and grants exactly the permissions you tick."}
          </DialogDescription>
        </DialogHeader>

        <form action={action} className="flex flex-col gap-4">
          {editing ? <input type="hidden" name="profile_id" value={admin!.id} /> : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={admin?.name ?? ""} required />
            </div>
            {editing ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="password">New password (optional)</Label>
                <PasswordInput id="password" name="password" minLength={8} />
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">Login email</Label>
                <Input id="email" name="email" type="email" required />
              </div>
            )}
          </div>

          {!editing ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Password</Label>
              <PasswordInput id="password" name="password" minLength={8} required />
            </div>
          ) : null}

          <div
            className="flex flex-col gap-3"
            role="group"
            aria-labelledby={`${uid}-permissions`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Label asChild>
                <span id={`${uid}-permissions`}>Permissions</span>
              </Label>
              <span className="text-small text-fg-subtle">
                {selected.length} of {grantable.length}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setSelected(preset.capabilities.filter((c) => grantable.includes(c)))
                  }
                >
                  {preset.label}
                </Button>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelected([...grantable])}
              >
                Everything
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelected([])}
              >
                Clear
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {grantable.map((capability) => (
                <label
                  key={capability}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-body text-fg-body hover:bg-bg-hover"
                >
                  <input
                    type="checkbox"
                    name="capability"
                    value={capability}
                    checked={selected.includes(capability)}
                    onChange={() => toggle(capability)}
                    className="size-4 accent-[var(--accent-blue)]"
                  />
                  {labels[capability] ?? capability}
                </label>
              ))}
            </div>
          </div>

          {error ? (
            <p className="text-body text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : editing ? "Save permissions" : "Create admin"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
