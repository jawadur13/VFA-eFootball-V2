"use client";

import { useId, useState } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { bioCounter } from "@/lib/bio-counter";
import { BIO_MAX, bioOverLimitMessage } from "@/lib/limits";
import { cn } from "@/lib/utils";

/**
 * A bio box with a live "n / N" counter tied to it (spec M12), shared by the
 * club branding and profile forms. Past the limit the counter turns red and
 * says what to do; the server refuses the save either way.
 */
export function BioField({
  id,
  label,
  defaultValue,
  placeholder,
  rows = 4,
}: {
  id: string;
  label: string;
  defaultValue: string | null;
  placeholder?: string;
  rows?: number;
}) {
  const [bio, setBio] = useState(defaultValue ?? "");
  const counterId = useId();
  const counter = bioCounter(bio, BIO_MAX);
  const message = bioOverLimitMessage(bio);

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        name="bio"
        value={bio}
        onChange={(event) => setBio(event.target.value)}
        aria-describedby={counterId}
        aria-invalid={counter.over || undefined}
        rows={rows}
        placeholder={placeholder}
      />
      <p
        id={counterId}
        className={cn(
          "flex flex-wrap justify-between gap-x-3 text-small",
          counter.over ? "text-danger" : "text-fg-subtle",
        )}
      >
        {message ? <span>{message}</span> : null}
        <span className="tnum ml-auto">{counter.label}</span>
      </p>
    </div>
  );
}
