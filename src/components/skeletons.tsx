import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";
import { PageContainer, type PageKind } from "@/components/ui/page-container";

/*
  The building blocks of every loading state.

  Each mirrors the real thing's container, grid and spacing classes, so the
  swap from skeleton to page moves nothing. They are presentational only: no
  data, no client code, safe in a `loading.tsx` and in a Suspense fallback.

  Heights follow the real controls: inputs, selects and buttons are `h-9`, tab
  lists are a `h-10` trigger inside `p-1.5`, a page title is 32px (44px from
  `sm`) and a description line is a 15px body line.
*/

/**
 * The outer shell of a loading state: marked busy, one sr-only announcement,
 * and the same vertical rhythm as the pages (`gap-6`; pass `gap-8` where the
 * page uses it). No padding of its own: the layout's `<main>` already has it,
 * and doubling it is what made the old skeletons jump.
 */
export function LoadingShell({
  label,
  className,
  container,
  children,
}: {
  /** What is loading, for a screen reader: "Loading standings…". */
  label: string;
  className?: string;
  /**
   * The page container to sit in, matching the page it stands in for. Public
   * `loading.tsx` files pass it (pages choose their own container); leave it
   * off where an outer layout already supplies one.
   */
  container?: PageKind;
  children: React.ReactNode;
}) {
  const content = (
    <>
      <span className="sr-only">{label}</span>
      {children}
    </>
  );
  const classes = cn("flex flex-col gap-6", className);
  return container ? (
    <PageContainer kind={container} aria-busy="true" className={classes}>
      {content}
    </PageContainer>
  ) : (
    <div aria-busy="true" className={classes}>
      {content}
    </div>
  );
}

/** `PageHeader`: a title, an optional description line, an optional action. */
export function PageHeaderSkeleton({
  titleWidth = "w-48",
  descriptionWidth = "w-96",
  description = true,
  action,
}: {
  titleWidth?: string;
  descriptionWidth?: string;
  description?: boolean;
  /** Width of the action control (the season switcher is `sm:w-56`). */
  action?: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <Skeleton className={cn("h-8 max-w-full sm:h-11", titleWidth)} />
        {description ? (
          <Skeleton className={cn("h-6 max-w-full", descriptionWidth)} />
        ) : null}
      </div>
      {action ? <Skeleton className={cn("h-9 w-full", action)} /> : null}
    </div>
  );
}

/**
 * `FilterBar`: a row of h-9 controls. Each entry is the width class the real
 * control has from `sm`; below that every control is full width, as it is.
 */
export function FilterBarSkeleton({
  controls = ["sm:w-72"],
}: {
  controls?: string[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {controls.map((width, index) => (
        <Skeleton key={index} className={cn("h-9 w-full", width)} />
      ))}
    </div>
  );
}

/** A tab list: `TabsList` with its h-10 triggers. */
export function TabsSkeleton({ tabs = 4 }: { tabs?: number }) {
  return (
    <Surface
      pad="none"
      className="flex h-[52px] w-fit max-w-full items-center gap-1 overflow-hidden p-1.5"
    >
      {Array.from({ length: tabs }).map((_, index) => (
        <Skeleton key={index} className="h-10 w-24 rounded-lg bg-bg-hover/60" />
      ))}
    </Surface>
  );
}

/**
 * A table in its card: header row and body rows. `columns` is one width class
 * per column, the first two usually being rank and name. A column starting
 * `hidden` is hidden the way the real table hides it.
 */
export function TableSkeleton({
  columns,
  rows = 8,
  rowHeight = "h-[53px]",
  className,
}: {
  columns: string[];
  rows?: number;
  rowHeight?: string;
  className?: string;
}) {
  return (
    <Surface pad="none" className={cn("overflow-hidden", className)}>
      <div className="flex h-10 items-center gap-4 border-b border-border px-4">
        {columns.map((width, index) => (
          <Skeleton
            key={index}
            className={cn("h-3.5 bg-bg-hover/60", width, index === 1 && "flex-1")}
          />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, row) => (
        <div
          key={row}
          className={cn(
            "flex items-center gap-4 border-b border-border px-4 last:border-0",
            rowHeight,
          )}
        >
          {columns.map((width, index) => (
            <Skeleton
              key={index}
              className={cn("h-4", width, index === 1 && "flex-1")}
            />
          ))}
        </div>
      ))}
    </Surface>
  );
}

/**
 * The directory cards (teams, managers, players): a crest or photo and two
 * lines, in the `grid-cols-1 sm:2 lg:3` grid those pages use.
 */
export function CardGridSkeleton({
  count = 9,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3",
        className,
      )}
    >
      {Array.from({ length: count }).map((_, index) => (
        <Surface key={index} pad="none" className="flex items-center gap-3 p-4">
          <Skeleton className="size-11 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-4 w-2/5" />
          </div>
        </Surface>
      ))}
    </div>
  );
}

/** One `MatchCard`. */
export function MatchCardSkeleton() {
  return (
    <Surface pad="none" className="flex min-w-0 flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-4 w-16" />
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="size-6 shrink-0 rounded-full" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-5 w-5" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="size-6 shrink-0 rounded-full" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-5 w-5" />
        </div>
      </div>
    </Surface>
  );
}

/**
 * `MatchList`: dated sections, each a heading over a two-column grid of match
 * cards.
 */
export function MatchListSkeleton({
  sections = 2,
  perSection = 4,
}: {
  sections?: number;
  perSection?: number;
}) {
  return (
    <div className="flex flex-col gap-8">
      {Array.from({ length: sections }).map((_, section) => (
        <section key={section} className="flex flex-col gap-3">
          <Skeleton className="h-7 w-44" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Array.from({ length: perSection }).map((_, index) => (
              <MatchCardSkeleton key={index} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** A row of `StatTile`s, in the records page's grid. */
export function StatTilesSkeleton({
  count = 5,
  className = "grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5",
}: {
  count?: number;
  /** The grid classes, where the page's differ from the records page's. */
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col gap-1 rounded-xl bg-bg-elev p-4"
        >
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-8 w-20" />
        </div>
      ))}
    </div>
  );
}

/** A heading with a short line under it, as a section opens. */
export function SectionHeadingSkeleton({ width = "w-48" }: { width?: string }) {
  return <Skeleton className={cn("h-7 max-w-full", width)} />;
}

/** A plain card holding a few lines of text. */
export function TextCardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <Surface pad="none" className="flex flex-col gap-2 p-4">
      <Skeleton className="h-5 w-2/5" />
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton
          key={index}
          className={cn("h-4", index === lines - 1 ? "w-3/5" : "w-full")}
        />
      ))}
    </Surface>
  );
}

/** `EntityHeader`: the rounded card at the top of a club, player or manager page. */
export function EntityHeaderSkeleton({ mediaSize = "size-[72px]" }: { mediaSize?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-4 overflow-hidden rounded-2xl bg-bg-elev p-5 shadow-e2 sm:p-6">
      <Skeleton className={cn("shrink-0 rounded-xl", mediaSize)} />
      <div className="flex min-w-0 flex-col gap-2">
        <Skeleton className="h-8 w-56 max-w-full sm:h-11 sm:w-72" />
        <Skeleton className="h-5 w-48 max-w-full" />
      </div>
    </div>
  );
}

/**
 * The stats page's body: the filter bar and the leaderboard table. Shared by
 * the live page and the archived season's, which differ only in the header.
 */
export function StatsBodySkeleton() {
  return (
    <>
      <FilterBarSkeleton controls={["sm:w-72", "sm:w-60", "sm:w-52", "sm:w-52"]} />
      <TableSkeleton
        columns={["w-6", "w-40", "hidden w-32 sm:block", "w-10", "w-6", "w-6"]}
        rows={10}
      />
    </>
  );
}

/** The standings body: a search and competition filter over league tables. */
export function StandingsBodySkeleton() {
  const columns = [
    "w-6",
    "w-40",
    "w-8",
    "w-8",
    "w-8",
    "w-8",
    "hidden w-8 sm:block",
    "hidden w-8 sm:block",
    "w-8",
    "hidden w-8 sm:block",
    "hidden w-24 md:block",
  ];
  return (
    <>
      <FilterBarSkeleton controls={["sm:w-72", "sm:w-52"]} />
      {[8, 6].map((rows, index) => (
        <section key={index} className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-14 rounded-full" />
            <Skeleton className="h-7 w-56 max-w-full" />
          </div>
          <TableSkeleton columns={columns} rows={rows} />
        </section>
      ))}
    </>
  );
}

/** A filter bar over dated match cards: fixtures, results, matchday. */
export function MatchesBodySkeleton({
  lead = false,
  controls = ["sm:w-72", "sm:w-52"],
}: {
  /** The small "Season 8" line the results page puts above its filters. */
  lead?: boolean;
  controls?: string[];
}) {
  return (
    <>
      {lead ? <Skeleton className="h-5 w-40" /> : null}
      <FilterBarSkeleton controls={controls} />
      <MatchListSkeleton />
    </>
  );
}

/**
 * An admin list page: header with its action, a filter bar, and a table (a
 * stack of cards on a phone, where the real pages switch to cards at `sm`).
 */
export function AdminListSkeleton({
  label,
  action = "sm:w-36",
  controls = ["sm:w-72", "sm:w-52"],
  columns,
  rows = 8,
}: {
  label: string;
  action?: string | null;
  controls?: string[] | null;
  columns: string[];
  rows?: number;
}) {
  return (
    <LoadingShell label={label}>
      <PageHeaderSkeleton
        titleWidth="w-40"
        descriptionWidth="w-80"
        action={action ?? undefined}
      />
      {controls ? <FilterBarSkeleton controls={controls} /> : null}
      <div className="flex flex-col gap-3 sm:hidden">
        {Array.from({ length: 5 }).map((_, index) => (
          <TextCardSkeleton key={index} lines={2} />
        ))}
      </div>
      <TableSkeleton columns={columns} rows={rows} className="hidden sm:block" />
    </LoadingShell>
  );
}
