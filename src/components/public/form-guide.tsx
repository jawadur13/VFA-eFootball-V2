import { cn } from "@/lib/utils";
import type { Outcome } from "@/lib/competitions";

const STYLE: Record<Outcome, string> = {
  W: "bg-success/20 text-success border-success/40",
  D: "bg-warning/20 text-warning border-warning/40",
  L: "bg-danger/20 text-danger border-danger/40",
};

/** Last-N W/D/L pills. Most recent last. Meaning is never color-only (letter). */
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
  return (
    <div
      className={cn("flex gap-1", className)}
      aria-label={"Form: " + results.join(", ")}
      role="img"
    >
      {results.map((r, i) => (
        <span
          key={i}
          className={cn(
            "flex size-5 items-center justify-center rounded border text-[11px] font-bold",
            STYLE[r],
          )}
        >
          {r}
        </span>
      ))}
    </div>
  );
}
