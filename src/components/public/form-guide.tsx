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
  compact = false,
}: {
  results: Outcome[];
  className?: string;
  /**
   * Plain dots (no letters) under 24rem, small lettered pills under 28rem, and the last five at most.
   * For a table cell on a phone; it sizes by container, so the table must sit
   * in an `@container`, as `ResponsiveTable` does.
   */
  compact?: boolean;
}) {
  if (compact) results = results.slice(-5);
  if (results.length === 0) {
    return <span className="text-small text-fg-subtle">—</span>;
  }
  const last = results.length - 1;
  return (
    <div className={cn(compact ? "flex items-center gap-1 @md:gap-1.5" : "flex gap-1.5", className)} aria-label={formLabel(results)} role="img">
      {results.map((r, i) => (
        <span
          key={i}
          className={`flex ${compact ? "size-3 @sm:size-5 @md:size-6" : "size-6"} shrink-0 items-center justify-center rounded-md text-small font-bold leading-none ${STYLE[r]} ${
            i === last ? "ring-2 ring-fg/70" : ""
          }`}
        >
          {compact ? <span className="hidden @sm:inline">{r}</span> : r}
          {i === last ? <span className="sr-only"> latest</span> : null}
        </span>
      ))}
    </div>
  );
}
