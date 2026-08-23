import { cn } from "@/lib/utils";

/**
 * The top of every page: what it is, what it is about, and the one thing you
 * came to do.
 *
 * A single component because the old pages each invented their own header —
 * some with the action beside the title, some below, some with the description
 * in a card. Consistency here is most of what makes a site feel finished.
 */
export function PageHeader({
  title,
  description,
  action,
  meta,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** The primary action. One only — anything else belongs in a Toolbar. */
  action?: React.ReactNode;
  /** Badges or a switcher that qualify the title. */
  meta?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-4", className)}>
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title font-display text-fg sm:text-display">{title}</h1>
          {meta}
        </div>
        {description ? (
          <p className="max-w-2xl text-body text-fg-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  );
}

/**
 * A heading inside a page. Same shape as PageHeader, one step down, so a page
 * and its sections are obviously related rather than two different designs.
 */
export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-title font-display text-fg">{title}</h2>
        {description ? (
          <p className="max-w-2xl text-small text-fg-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  );
}
