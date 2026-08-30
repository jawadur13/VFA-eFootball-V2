import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * The top of every page: what it is, what it is about, and the one thing you
 * came to do.
 *
 * A single component because the old pages each invented their own header —
 * some with the action beside the title, some below, some with the description
 * in a card. Consistency here is most of what makes a site feel finished.
 */
/*
  The action buttons wrap on a phone.

  They used to be `shrink-0`, which is right on a wide screen — a long title
  should not squash the buttons beside it — and wrong on a narrow one. A
  `shrink-0` box keeps its max-content width, so it never shrinks, so its own
  `flex-wrap` never gets a reason to wrap: on /admin/players three buttons sat
  in a 489px row on a 390px screen and took the page with them. Below `sm` they
  may shrink, and having shrunk, they wrap.
*/
export function PageHeader({
  title,
  description,
  action,
  meta,
  back,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** The primary action. One only — anything else belongs in a Toolbar. */
  action?: React.ReactNode;
  /** Badges or a switcher that qualify the title. */
  meta?: React.ReactNode;
  /** Where this page sits — the one screen up from it. */
  back?: { href: string; label: React.ReactNode };
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-4", className)}>
      <div className="flex min-w-0 flex-col gap-2">
        {back ? (
          <Link
            href={back.href}
            className="text-small text-fg-subtle transition-colors hover:text-fg"
          >
            ← {back.label}
          </Link>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title font-display text-fg sm:text-display">{title}</h1>
          {meta}
        </div>
        {description ? (
          <p className="max-w-2xl text-body text-fg-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{action}</div> : null}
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
      {action ? <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{action}</div> : null}
    </div>
  );
}

/**
 * The top of a profile: a club, a player, a manager, a competition. The crest
 * or photo, the name, and the few facts that qualify it.
 *
 * Those four pages each built this banner themselves, which is why the name
 * was three different sizes and the avatar fell back three different ways.
 */
export function EntityHeader({
  media,
  title,
  meta,
  action,
  accent,
  className,
}: {
  media?: React.ReactNode;
  title: React.ReactNode;
  /** The facts under the name — a club link, a position, a season. */
  meta?: React.ReactNode;
  action?: React.ReactNode;
  /** A competition colour, which washes the surface and edges it. */
  accent?: string;
  className?: string;
}) {
  return (
    <div
      style={accent ? { ["--comp" as string]: accent } : undefined}
      className={cn(
        "flex flex-wrap items-center gap-4 overflow-hidden rounded-2xl bg-bg-elev p-5 shadow-e2 sm:p-6",
        accent && "comp-wash comp-edge",
        className,
      )}
    >
      {media}
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-title font-display break-words text-fg sm:text-display">
          {title}
        </h1>
        {meta ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body text-fg-muted">
            {meta}
          </div>
        ) : null}
      </div>
      {action ? (
        <div className="ml-auto flex flex-wrap items-center gap-2 sm:shrink-0">{action}</div>
      ) : null}
    </div>
  );
}
