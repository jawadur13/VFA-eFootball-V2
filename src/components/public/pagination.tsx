import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageLabel } from "./pagination.logic";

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
  pages,
  params,
  className,
}: {
  basePath: string;
  /** 1-based. */
  page: number;
  hasMore: boolean;
  /** Total pages, when the caller knows it, for "Page x of y". */
  pages?: number;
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
        <Button asChild variant="outline" className="gap-1 text-fg-body">
          <Link href={href(page - 1)} rel="prev">
            <ChevronLeft />
            Newer
          </Link>
        </Button>
      ) : (
        <span />
      )}

      <span className="text-body whitespace-nowrap text-fg-subtle">{pageLabel(page, pages)}</span>

      {hasMore ? (
        <Button asChild variant="outline" className="gap-1 text-fg-body">
          <Link href={href(page + 1)} rel="next">
            Older
            <ChevronRight />
          </Link>
        </Button>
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
