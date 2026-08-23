import { cn } from "@/lib/utils";

/**
 * A raised surface — the redesign's replacement for
 * `rounded-xl bg-bg-elev shadow-e1 p-4`, which was on almost every
 * block in the app and gave nothing any weight of its own.
 *
 * Depth comes from the surface step and a shadow. **Never a border as well**:
 * a card that is both lighter *and* outlined is doing the same job twice, and
 * that doubling is what made every screen look like a stack of equal boxes.
 */
export function Surface({
  level = 1,
  padded = true,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /** 1 sits on the page; 2 sits on a level-1 surface. */
  level?: 1 | 2;
  padded?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl",
        level === 1 ? "bg-bg-elev shadow-e1" : "bg-bg-raised",
        padded && "p-4 sm:p-5",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * A surface that belongs to a competition: its colour washes the top and edges
 * the left, so a page announces which competition it is before you read a word.
 *
 * `accent` is a CSS colour — `COMPETITION_META[code].accentVar`.
 */
export function CompetitionSurface({
  accent,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { accent: string }) {
  return (
    <div
      style={{ ["--comp" as string]: accent }}
      className={cn(
        "comp-wash comp-edge overflow-hidden rounded-xl bg-bg-elev shadow-e1",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * A single number with its label — points, goals, matches played.
 *
 * The number uses the `stat` type role, so it reads as a figure rather than as
 * more prose at the same size as everything else.
 */
export function StatTile({
  label,
  value,
  hint,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1 rounded-xl bg-bg-elev p-4", className)}>
      <span className="text-small text-fg-subtle">{label}</span>
      <span className="text-stat font-display text-fg">{value}</span>
      {hint ? <span className="text-small text-fg-subtle">{hint}</span> : null}
    </div>
  );
}

/**
 * The row of controls above a list: filters on the left, actions on the right,
 * wrapping sensibly on a phone rather than squeezing.
 */
export function Toolbar({
  filters,
  actions,
  className,
}: {
  filters?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  if (!filters && !actions) return null;
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3", className)}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">{filters}</div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}
