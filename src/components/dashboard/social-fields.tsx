"use client";

import { SOCIALS } from "@/lib/socials";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Every place a club or a manager can be found, as one block of fields.
 *
 * Shared by both forms because there is no reason for a club to be reachable
 * on Facebook and a manager not to be — and because ten fields written twice
 * is ten chances for the two to drift.
 *
 * Ids are prefixed, since both forms could one day sit on one page and two
 * inputs cannot answer to `#facebook`. The `name` is the stored key and must
 * not be prefixed.
 */
export function SocialFields({
  values,
  idPrefix,
  legend = "Links",
}: {
  values: Record<string, string> | null | undefined;
  idPrefix: string;
  legend?: string;
}) {
  const filled = values ?? {};

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-body font-medium text-fg">{legend}</legend>
      <p className="text-small text-fg-subtle">
        All optional. A username is enough — a full address works too.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SOCIALS.map((social) => (
          <div key={social.key} className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-${social.key}`}>{social.label}</Label>
            <Input
              id={`${idPrefix}-${social.key}`}
              name={social.key}
              defaultValue={filled[social.key] ?? ""}
              placeholder={social.placeholder}
              maxLength={200}
            />
          </div>
        ))}
      </div>
    </fieldset>
  );
}
