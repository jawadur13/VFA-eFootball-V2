"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronsUpDown, Search, SlidersHorizontal, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { useNavigate } from "@/lib/use-navigate";
import { cn } from "@/lib/utils";
import {
  activeFilterCount,
  applyDraft,
  sentSearch,
  sheetParams,
  syncSearch,
  withChanges,
  type ParamChanges,
  type SearchSync,
} from "./filters.logic";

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
    (changes: ParamChanges) => {
      const query = withChanges(params, changes).toString();
      // In a transition: the old list stays on screen, dimmed, until the new
      // one is ready, and `pending` lets the control that changed show it.
      navigate(query ? `${pathname}?${query}` : pathname, { replace: true, scroll: false });
    },
    [params, pathname, navigate],
  );
  return { setParams, pending };
}

/**
 * Where a filter control reads and writes its params.
 *
 * Normally the URL. Inside the filter sheet it is a draft instead: the
 * controls change the draft, and only "Apply" turns it into a navigation, so
 * picking a club and then a position is one round trip rather than two.
 *
 * A custom control placed in a FilterBar must use `useFilterParams` rather
 * than writing the URL itself, or Apply has no way to know about its change.
 */
export type ParamSource = {
  params: { get(key: string): string | null };
  setParams: (changes: ParamChanges) => void;
  pending: boolean;
};

const DraftParams = React.createContext<ParamSource | null>(null);

export { useParamSource as useFilterParams };

function useParamSource(): ParamSource {
  const draft = React.useContext(DraftParams);
  const params = useSearchParams();
  const { setParams, pending } = useSetParams();
  return draft ?? { params, setParams, pending };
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
  const { params, setParams, pending } = useParamSource();
  const urlValue = params.get(param) ?? "";
  const [value, setValue] = React.useState(urlValue);
  const [seen, setSeen] = React.useState<SearchSync>({ url: urlValue, pending: [] });
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  /*
    Follow the URL when something else moves it — Back, a "Clear search"
    elsewhere on the page — but not when it is one of this box's own
    searches landing, however many are in flight (`syncSearch`). Adjusted
    during render, React's pattern for state
    that follows a prop, so there is no effect and the input never remounts:
    focus stays where it is.
  */
  const sync = syncSearch(seen, urlValue, value);
  if (sync) {
    setSeen(sync.seen);
    if (sync.value !== value) setValue(sync.value);
  }

  const push = React.useCallback(
    (next: string) => {
      if (timer.current) clearTimeout(timer.current);
      const sent = next.trim();
      timer.current = setTimeout(() => {
        timer.current = null;
        // Recorded as it is sent, so every search still in flight is known.
        setSeen((cur) => sentSearch(cur, sent));
        setParams({ [param]: sent || null });
      }, 300);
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
        // NoMatches' Clear finds the box by this, to put focus back in it.
        data-search-param={param}
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          push(event.target.value);
        }}
        className="pr-9 pl-9 pointer-coarse:pr-11 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setValue("");
            if (timer.current) clearTimeout(timer.current);
            timer.current = null;
            setSeen((cur) => sentSearch(cur, ""));
            setParams({ [param]: null });
          }}
          // 44px wide on touch, like every other control (the box is 44 tall there).
          className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-md text-fg-subtle transition-colors hover:text-fg pointer-coarse:w-11"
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
  const { params, setParams, pending } = useParamSource();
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
  const { params, setParams, pending } = useParamSource();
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
type SortHeaderProps = {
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
};

/**
 * Reads the URL, so on a prerendered page it waits for the browser; until
 * then it shows as an unsorted column (docs/18, "CPU first").
 */
export function SortHeader(props: SortHeaderProps) {
  return (
    <React.Suspense fallback={<SortHeaderLabel {...props} />}>
      <LiveSortHeader {...props} />
    </React.Suspense>
  );
}

function sortHeaderClass(active: boolean, align: SortHeaderProps["align"], className?: string) {
  return cn(
    // The label is about 24px tall; on touch an invisible box around it
    // makes the hit area 40px — the whole header row, and no further, so
    // it never reaches into the first data row.
    "relative -mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 transition-colors hover:text-fg pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-2",
    active ? "text-fg" : "text-fg-subtle",
    align === "center" && "justify-center",
    align === "right" && "justify-end",
    className,
  );
}

function SortHeaderLabel({ children, align = "left", className }: SortHeaderProps) {
  return (
    <span className={sortHeaderClass(false, align, className)}>
      {children}
      <ChevronsUpDown className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
    </span>
  );
}

function LiveSortHeader({
  field,
  children,
  align = "left",
  className,
  sortParam = "sort",
  dirParam = "dir",
}: SortHeaderProps) {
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
      className={sortHeaderClass(active, align, className)}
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
 *
 * Three slots, so the bar never has to inspect what it was given:
 * - `search`: the SearchInput. It always stays inline.
 * - `children`: the other controls (FilterSelect, SortSelect, or a custom
 *   control built on `useFilterParams`).
 * - `aside`: text that belongs beside the row, such as "12 of 30". It is
 *   never moved into the sheet.
 *
 * On a phone, and in the app at every size, a row of dropdowns would wrap
 * into a stack above the list. There it collapses (spec §5.4): the search
 * stays inline, and the children move behind one "Filters (n)" button that
 * opens a bottom sheet with Apply and Clear. The switch is CSS — the inline
 * copies of the children are `display: none` there, so only one copy is ever
 * in the accessibility tree, and the sheet's copy only exists while the sheet
 * is open. On the wide website nothing changes.
 */
type FilterBarProps = {
  search?: React.ReactElement<{ param?: string; placeholder?: string }>;
  /** The search's param, when it is not the SearchInput's own `param` (default `q`). */
  searchParam?: string;
  children?: React.ReactNode;
  aside?: React.ReactNode;
  /** Params this bar owns. Anything else in the URL is left alone. */
  params: string[];
  className?: string;
};

export function FilterBar(props: FilterBarProps) {
  /*
    The bar reads the URL, so on a prerendered page it waits for the browser.
    Until then a look-alike holds its place: the same height, nothing to press
    (docs/18, "CPU first"). On a page rendered per request it never shows.
  */
  return (
    <React.Suspense fallback={<FilterBarPlaceholder {...props} />}>
      <LiveFilterBar {...props} />
    </React.Suspense>
  );
}

function FilterBarPlaceholder({ search, children, aside, className }: FilterBarProps) {
  const hasControls = React.Children.toArray(children).length > 0;
  return (
    <div data-slot="filter-bar" className={cn("flex flex-wrap items-center gap-3", className)}>
      {search ? (
        <div className={cn(hasControls && "min-w-0 flex-1 basis-48", "relative w-full sm:w-72")}>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle"
            aria-hidden="true"
          />
          <Input
            type="search"
            disabled
            aria-label={search.props.placeholder ?? "Search"}
            placeholder={search.props.placeholder ?? "Search…"}
            className="pr-9 pl-9"
          />
        </div>
      ) : null}
      {hasControls ? (
        <Button variant="outline" disabled className="h-11 shrink-0">
          <SlidersHorizontal aria-hidden="true" />
          Filters
        </Button>
      ) : null}
      {aside}
    </div>
  );
}

function LiveFilterBar({
  search,
  searchParam,
  children,
  aside,
  params: owned,
  className,
}: FilterBarProps) {
  const params = useSearchParams();
  const pathname = usePathname();
  const { setParams } = useSetParams();
  const { navigate, pending } = useNavigate();
  const active = owned.filter((key) => params.get(key));

  const hasControls = React.Children.toArray(children).length > 0;
  const searchKey = search ? (searchParam ?? search.props.param ?? "q") : null;
  const keys = sheetParams(owned, searchKey);
  const count = activeFilterCount(keys, params);

  const [open, setOpen] = React.useState(false);
  // The sheet's working copy, and which keys it changed: Apply writes only those.
  const [draft, setDraft] = React.useState<{ params: URLSearchParams; touched: string[] }>(() => ({
    params: new URLSearchParams(),
    touched: [],
  }));
  const source = React.useMemo<ParamSource>(
    () => ({
      params: draft.params,
      setParams: (changes) =>
        setDraft((current) => ({
          params: withChanges(current.params, changes),
          touched: [...current.touched, ...Object.keys(changes)],
        })),
      pending: false,
    }),
    [draft.params, setDraft],
  );

  const go = (next: URLSearchParams | null) => {
    setOpen(false);
    if (!next) return;
    const query = next.toString();
    navigate(query ? `${pathname}?${query}` : pathname, { replace: true, scroll: false });
  };

  const clearInline =
    active.length > 0 ? (
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setParams(Object.fromEntries(owned.map((key) => [key, null])))}
        // Where the sheet takes over, it has its own Clear.
        className={hasControls ? "hidden web:wide:inline-flex" : undefined}
      >
        <X className="size-4" aria-hidden="true" />
        Clear {active.length === 1 ? "filter" : `${active.length} filters`}
      </Button>
    ) : null;

  // Nothing to collapse: a search on its own stays the row it always was.
  if (!hasControls) {
    return (
      <div data-slot="filter-bar" className={cn("flex flex-wrap items-center gap-3", className)}>
        {search}
        {aside}
        {clearInline}
      </div>
    );
  }

  return (
    <div data-slot="filter-bar" className={cn("flex flex-wrap items-center gap-3", className)}>
      {search ? <div className="min-w-0 flex-1 basis-48 web:wide:contents">{search}</div> : null}
      <div className="hidden web:wide:contents">{children}</div>

      <Sheet
        open={open}
        onOpenChange={(next) => {
          // A fresh draft from the URL each time it opens: closing without
          // Apply throws the draft away.
          if (next) setDraft({ params: new URLSearchParams(params.toString()), touched: [] });
          setOpen(next);
        }}
      >
        <SheetTrigger asChild>
          <Button
            variant="outline"
            aria-busy={pending || undefined}
            className="h-11 shrink-0 web:wide:hidden"
          >
            {pending ? <Spinner /> : <SlidersHorizontal aria-hidden="true" />}
            Filters{count > 0 ? ` (${count})` : ""}
          </Button>
        </SheetTrigger>
        <SheetContent aria-describedby={undefined}>
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
          </SheetHeader>
          <DraftParams.Provider value={source}>
            <div className="flex flex-col gap-3 [&>*]:w-full!">{children}</div>
          </DraftParams.Provider>
          <div className="mt-6 flex gap-3">
            <Button
              variant="outline"
              className="h-11 flex-1"
              onClick={() => go(withChanges(params, Object.fromEntries(keys.map((key) => [key, null]))))}
            >
              Clear
            </Button>
            <Button className="h-11 flex-1" onClick={() => go(applyDraft(params, draft.params, draft.touched))}>
              Apply
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {aside}
      {clearInline}
    </div>
  );
}
