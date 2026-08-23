import { cn } from "@/lib/utils";

/**
 * The one empty state, used across the public site and the admin console.
 *
 * `data-empty` is there so a check can tell "nothing matched" from "the filter
 * was ignored and everything came back". Those two look identical from the
 * outside otherwise, and the second is how a broken filter goes unnoticed.
 */
export function EmptyState({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      data-empty="true"
      className={cn(
        "rounded-xl bg-bg-elev p-8 text-center text-body text-fg-muted shadow-e1",
        className,
      )}
    >
      {children}
    </p>
  );
}
