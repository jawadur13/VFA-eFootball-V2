import { Skeleton } from "@/components/ui/skeleton";

/**
 * What a filtered list shows while its search params resolve. The page header
 * and the filter bar's slot are already on screen; this holds the place of the
 * rows, so nothing jumps when they arrive.
 */
export function ListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-11 w-full" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}
