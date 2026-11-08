import { cn } from "@/lib/utils";
import type { Outcome } from "@/lib/competitions";
import { formLabel } from "./form-guide.logic";

/*
 * Solid fills with page-colour letters: readable on any row, striped or
 * hovered, because the letter sits on the pill and not on the row. Ratios in
 * scripts/contrast-check.mjs. Size and colour are one static string each, so
 * no class merge can drop text-small.
 */
const STYLE: Record<Outcome, string> = {
  W: "bg-success text-bg",
  D: "bg-warning text-bg",
  L: "bg-danger text-bg",
};

/**
 * Last-N W/D/L pills, most recent last and ringed. Meaning is never colour-only:
 * each pill keeps its letter, and screen readers hear the words.
 */
export function FormGuide({
  results,
  className,
}: {
  results: Outcome[];
  className?: string;
}) {
  if (results.length === 0) {
    return <span className="text-small text-fg-subtle">—</span>;
  }
  const last = results.length - 1;
  return (
    <div className={cn("flex gap-1.5", className)} aria-label={formLabel(results)} role="img">
      {results.map((r, i) => (
        <span
          key={i}
          className={`flex size-6 shrink-0 items-center justify-center rounded-md text-small font-bold leading-none ${STYLE[r]} ${
            i === last ? "ring-2 ring-fg/70" : ""
          }`}
        >
          {r}
          {i === last ? <span className="sr-only"> latest</span> : null}
        </span>
      ))}
    </div>
  );
}
