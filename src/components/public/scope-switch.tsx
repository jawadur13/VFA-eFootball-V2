"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SCOPE_LABEL, SCOPES, type Scope } from "@/lib/friendlies";

/**
 * All / Official / Friendly over a block of numbers. The server renders all
 * three views; this only chooses which one shows, so the page stays static and
 * the URL does not change. All is the default (friendlies count, like any
 * match); without script the All view is what shows.
 */
export function ScopeSwitch({
  views,
  label = "Matches counted",
  className,
}: {
  views: Record<Scope, ReactNode>;
  label?: string;
  className?: string;
}) {
  const [scope, setScope] = useState<Scope>("all");
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div role="radiogroup" aria-label={label} className="inline-flex w-fit gap-1 rounded-lg bg-bg-raised p-1">
        {SCOPES.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={scope === s}
            aria-controls={`${id}-view`}
            onClick={() => setScope(s)}
            className={cn(
              "min-h-9 rounded-md px-3 text-small font-medium transition-colors pointer-coarse:min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              scope === s ? "bg-bg-elev text-fg shadow-e1" : "text-fg-muted hover:text-fg",
            )}
          >
            {SCOPE_LABEL[s]}
          </button>
        ))}
      </div>
      <div id={`${id}-view`}>{views[scope]}</div>
    </div>
  );
}
