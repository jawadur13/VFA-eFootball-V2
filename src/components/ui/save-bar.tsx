"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/**
 * Sticky bottom bar for pages that edit many rows and save them together
 * (spec X5). Shown only while there are unsaved changes; while it is shown,
 * leaving or reloading the page asks first.
 */
export function SaveBar({
  count,
  onSave,
  onDiscard,
  pending = false,
}: {
  count: number;
  onSave: () => void;
  onDiscard: () => void;
  pending?: boolean;
}) {
  useEffect(() => {
    if (count <= 0) return;
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Older browsers need a returnValue to show the prompt.
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [count]);

  if (count <= 0) return null;

  return (
    <div
      role="region"
      aria-label="Unsaved changes"
      data-slot="save-bar"
      className="sticky bottom-0 z-30 mt-4 rounded-t-lg border border-b-0 border-border bg-bg-elev/95 px-4 pt-3 pb-safe shadow-e3 backdrop-blur [--pb-safe-min:0.75rem]"
    >
      {/* Wraps onto two lines on the narrowest phones rather than overflowing. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="min-w-0 text-body text-fg-body" aria-live="polite">
          {count === 1 ? "1 unsaved change" : `${count} unsaved changes`}
        </p>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Button type="button" variant="ghost" onClick={onDiscard} disabled={pending}>
            Discard
          </Button>
          <Button type="button" onClick={onSave} disabled={pending} aria-busy={pending || undefined}>
            {pending ? "Saving…" : count === 1 ? "Save 1 change" : `Save ${count} changes`}
          </Button>
        </div>
      </div>
    </div>
  );
}
