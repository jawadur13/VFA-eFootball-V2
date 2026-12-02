import { cn } from "@/lib/utils";

/** A small "H" or "A", in the same two colours wherever a list says home or away. */
export function VenuePill({ venue }: { venue: "H" | "A" }) {
  return (
    <span
      title={venue === "H" ? "Home" : "Away"}
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded text-[0.75rem] font-bold",
        venue === "H" ? "bg-success/15 text-badge-success-fg" : "bg-comp-vpl/15 text-badge-vpl-fg",
      )}
    >
      {venue}
    </span>
  );
}
