import { cn } from "@/lib/utils";

/**
 * Page widths by page type (spec §5.3, R3). Every page sits in one of these,
 * so a reading page keeps a comfortable line length and a dashboard can use a
 * wide screen, instead of everything sharing one fixed 72rem column.
 *
 * - reading — news articles, rules: a 720 px text column.
 * - data — standings, stats, results, records: 1280 px. The public layout's default.
 * - dashboard — home, matchday, team, player, match: 1440 px, 1600 px from 3xl.
 * - admin — fluid up to 1600 px.
 *
 * Centred, with the page gutters 16 / 24 / 32 px (phone / tablet / desktop).
 * The header and footer use the same width and gutters as `data`
 * (`PAGE_FRAME`), so their edges line up with the content.
 */
export type PageKind = "reading" | "data" | "dashboard" | "admin";

const WIDTH: Record<PageKind, string> = {
  reading: "max-w-[45rem]",
  data: "max-w-[80rem]",
  dashboard: "max-w-[90rem] 3xl:max-w-[100rem]",
  admin: "max-w-[100rem]",
};

/** Centring and gutters shared by every page container, the header and the footer. */
export const PAGE_GUTTERS = "mx-auto w-full px-4 sm:px-6 lg:px-8";

/** The site frame: header and footer inner containers align with `data` pages. */
export const PAGE_FRAME = `${PAGE_GUTTERS} ${WIDTH.data}`;

export function PageContainer({
  kind,
  as: Tag = "div",
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  kind: PageKind;
  /** Not "main": the layout already renders the page's one <main>. */
  as?: "div" | "section" | "article";
}) {
  const Comp = Tag as "div";
  return (
    <Comp className={cn(PAGE_GUTTERS, WIDTH[kind], className)} {...props}>
      {children}
    </Comp>
  );
}
