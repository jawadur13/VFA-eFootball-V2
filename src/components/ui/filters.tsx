"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronsUpDown, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useNavigate } from "@/lib/use-navigate";
import { cn } from "@/lib/utils";

/**
 * Filters, search and sorting — all of it in the URL.
 *
 * The URL is the state. A filtered list can then be linked, bookmarked, and
 * reached with the back button, and the server can do the filtering against
 * the database instead of the browser hiding rows it already downloaded —
 * which matters here because these lists are paginated. Filtering a page of
 * fifty in the browser would only ever filter those fifty.
 */

/** Everything writes params the same way, so they compose without clashing. */
function useSetParams() {
  const { navigate, pending } = useNavigate();
  const pathname = usePathname();
  const params = useSearchParams();

  const setParams = React.useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === "" || value === "all") next.delete(key);
        else next.set(key, value);
      }
      // Narrowing a list while on page 3 of the old one lands you past the
      // end of the new one, which reads as "no results".
      next.delete("page");
      const query = next.toString();
      // In a transition: the old list stays on screen, dimmed, until the new
      // one is ready, and `pending` lets the control that changed show it.
      navigate(query ? `${pathname}?${query}` : pathname, { replace: true, scroll: false });
    },
    [params, pathname, navigate],
  );
  return { setParams, pending };
}

/**
 * A search box that filters as you type.
 *
 * Debounced, because a keystroke is not a query — without it every letter is
 * a round trip and the list flickers through five intermediate results on the
 * way to the one you wanted.
 */
export function SearchInput({
  placeholder = "Search…",
  param = "q",
  className,
}: {
  placeholder?: string;
  param?: string;
  className?: string;
}) {
  const params = useSearchParams();
  const { setParams, pending } = useSetParams();
  const [value, setValue] = React.useState(params.get(param) ?? "");
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const push = React.useCallback(
    (next: string) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setParams({ [param]: next.trim() || null }), 300);
    },
    [param, setParams],
  );

  React.useEffect(() => {
    // Only to cancel a pending push if the box unmounts mid-type.
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <div className={cn("relative w-full sm:w-72", className)}>
      {pending ? (
        <Spinner className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" />
      ) : (
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle"
          aria-hidden="true"
        />
      )}
      <Input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          push(event.target.value);
        }}
        className="pr-9 pl-9"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setValue("");
            if (timer.current) clearTimeout(timer.current);
            setParams({ [param]: null });
          }}
          className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-fg-subtle transition-colors hover:text-fg"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export type FilterOption = { value: string; label: string };

/**
 * One dropdown filter.
 *
 * `all` is the value that means "no filter", and it is deleted from the URL
 * rather than written as `?status=all` — so a link to an unfiltered list is
 * the plain path, and "is anything filtered" is just "are there any params".
 */
export function FilterSelect({
  param,
  options,
  allLabel,
  label,
  className,
}: {
  param: string;
  options: FilterOption[];
  /** What the unfiltered choice is called — "All clubs", "Any status". */
  allLabel: string;
  /** Announced to a screen reader, which cannot see the column it sits over. */
  label?: string;
  className?: string;
}) {
  const params = useSearchParams();
  const { setParams, pending } = useSetParams();
  const current = params.get(param) ?? "all";

  return (
    <Select value={current} onValueChange={(value) => setParams({ [param]: value })}>
      <SelectTrigger
        aria-label={label ?? allLabel}
        className={cn("w-full min-w-0 sm:w-52", className)}
      >
        <SelectValue placeholder={allLabel} />
        {pending ? <Spinner className="ml-auto" /> : null}
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * A sort control for lists that are not tables — cards, tiles, a grid.
 *
 * Tables get `SortHeader` instead, because a table already has the place to
 * put it: the column heading.
 */
export function SortSelect({
  options,
  param = "sort",
  className,
}: {
  options: FilterOption[];
  param?: string;
  className?: string;
}) {
  const params = useSearchParams();
  const { setParams, pending } = useSetParams();
  const current = params.get(param) ?? options[0]?.value ?? "";

  return (
    <Select value={current} onValueChange={(value) => setParams({ [param]: value })}>
      <SelectTrigger aria-label="Sort by" className={cn("w-full min-w-0 sm:w-52", className)}>
        <SelectValue />
        {pending ? <Spinner className="ml-auto" /> : null}
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * A sortable column heading.
 *
 * Clicking the column you are already sorted by reverses it; clicking another
 * switches to it. `aria-sort` is what tells a screen reader the table is
 * ordered and by which column — without it the arrow is decoration.
 */
export function SortHeader({
  field,
  children,
  align = "left",
  className,
  sortParam = "sort",
  dirParam = "dir",
}: {
  field: string;
  children: React.ReactNode;
  align?: "left" | "center" | "right";
  className?: string;
  /**
   * Which URL params this header owns.
   *
   * A page with two sortable tables in it — a club's squad and its opponents —
   * would otherwise have them fighting over `?sort=`, and choosing a column in
   * one would silently reorder the other.
   */
  sortParam?: string;
  dirParam?: string;
}) {
  const params = useSearchParams();
  const { setParams, pending } = useSetParams();
  const active = params.get(sortParam) === field;
  const descending = active && params.get(dirParam) === "desc";

  const Icon = pending ? Spinner : !active ? ChevronsUpDown : descending ? ArrowDown : ArrowUp;

  return (
    <button
      type="button"
      onClick={() =>
        setParams({
          [sortParam]: field,
          [dirParam]: active && !descending ? "desc" : "asc",
        })
      }
      aria-busy={pending || undefined}
      className={cn(
        // The label is about 24px tall; on touch an invisible box around it
        // makes the hit area 40px — the whole header row, and no further, so
        // it never reaches into the first data row.
        "relative -mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 transition-colors hover:text-fg pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-2",
        active ? "text-fg" : "text-fg-subtle",
        align === "center" && "justify-center",
        align === "right" && "justify-end",
        className,
      )}
    >
      {children}
      <Icon
        className={cn("size-3.5 shrink-0", !active && "opacity-60")}
        aria-hidden="true"
      />
    </button>
  );
}

/** The `aria-sort` value for the column a SortHeader sits in. */
export function useSortState(field: string, sortParam = "sort", dirParam = "dir") {
  const params = useSearchParams();
  const active = params.get(sortParam) === field;
  if (!active) return "none" as const;
  return params.get(dirParam) === "desc"
    ? ("descending" as const)
    : ("ascending" as const);
}

/**
 * The row of controls above a list, with a way out of it.
 *
 * The reset only appears once something is filtered. A permanently visible
 * "Clear filters" on an unfiltered list is a button that does nothing, and
 * teaches you to ignore the row it sits in.
 */
export function FilterBar({
  children,
  /** Params this bar owns. Anything else in the URL is left alone. */
  params: owned,
  className,
}: {
  children: React.ReactNode;
  params: string[];
  className?: string;
}) {
  const params = useSearchParams();
  const { setParams } = useSetParams();
  const active = owned.filter((key) => params.get(key));

  return (
    <div
      data-slot="filter-bar"
      className={cn("flex flex-wrap items-center gap-3", className)}
    >
      {children}
      {active.length > 0 ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setParams(Object.fromEntries(owned.map((key) => [key, null])))}
        >
          <X className="size-4" aria-hidden="true" />
          Clear {active.length === 1 ? "filter" : `${active.length} filters`}
        </Button>
      ) : null}
    </div>
  );
}
