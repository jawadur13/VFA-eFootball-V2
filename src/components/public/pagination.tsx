import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Prev/next links, not a page-number strip.
 *
 * Plain links rather than a client component, so a paged list stays
 * prerenderable and works without JavaScript. The caller fetches one row more
 * than it shows and passes `hasMore` — cheaper and more honest than a COUNT
 * that can disagree with the page it labels.
 */
export function Pagination({
  basePath,
  page,
  hasMore,
  params,
  className,
}: {
  basePath: string;
  /** 1-based. */
  page: number;
  hasMore: boolean;
  /** Filters to carry across, so paging never drops them. */
  params?: Record<string, string | undefined>;
  className?: string;
}) {
  if (page === 1 && !hasMore) return null;

  const href = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value) query.set(key, value);
    }
    if (target > 1) query.set("page", String(target));
    const search = query.toString();
    return search ? `${basePath}?${search}` : basePath;
  };

  return (
    <nav
      aria-label="Pagination"
      className={cn("flex items-center justify-between gap-3", className)}
    >
      {page > 1 ? (
        <Link
          href={href(page - 1)}
          rel="prev"
          className="flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-body text-fg-body hover:bg-bg-hover"
        >
          <ChevronLeft className="size-4" />
          Newer
        </Link>
      ) : (
        <span />
      )}

      <span className="text-body text-fg-subtle">Page {page}</span>

      {hasMore ? (
        <Link
          href={href(page + 1)}
          rel="next"
          className="flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-body text-fg-body hover:bg-bg-hover"
        >
          Older
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

/** Read a `?page=` value, refusing anything that is not a sensible page. */
export function parsePage(value: string | undefined): number {
  const page = Number(value ?? 1);
  return Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1;
}
