import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A small spinner for a control whose change is on its way. Decorative: the
 * region it affects carries `aria-busy`, so this says nothing to a screen reader.
 */
export function Spinner({ className }: { className?: string }) {
  return (
    <Loader2
      aria-hidden="true"
      className={cn("size-4 shrink-0 text-fg-subtle motion-safe:animate-spin", className)}
    />
  );
}
