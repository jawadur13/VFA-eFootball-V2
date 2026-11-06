import { Skeleton } from "@/components/ui/skeleton";
import {
  LoadingShell,
  MatchesBodySkeleton,
} from "@/components/skeletons";

/**
 * What a streamed list shows while its search params resolve. The page header
 * is already on screen; this holds the place of what comes after it.
 *
 * `matches` (the default) is a filter bar over dated match cards: fixtures,
 * results and matchday. `rows` is a bare stack of rows, for a tab body.
 */
export function ListSkeleton({
  variant = "matches",
  rows = 6,
  lead = false,
}: {
  variant?: "matches" | "rows";
  rows?: number;
  /** A one-line caption above the filters, as the results page has. */
  lead?: boolean;
}) {
  if (variant === "rows") {
    return (
      <LoadingShell label="Loading…" className="gap-2">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </LoadingShell>
    );
  }
  return (
    <LoadingShell label="Loading matches…">
      <MatchesBodySkeleton lead={lead} />
    </LoadingShell>
  );
}
