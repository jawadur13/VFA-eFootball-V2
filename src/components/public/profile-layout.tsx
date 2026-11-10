import { cn } from "@/lib/utils";

/**
 * The dashboard layout of a club, player or manager page: from `lg`, a sticky
 * side card beside the content; below it, one column with the card first.
 *
 * The card is a single element that reshapes (see `ProfileCard`) rather than
 * two copies, so the page keeps exactly one `h1`.
 */
export function ProfileLayout({
  aside,
  children,
  className,
}: {
  aside: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6 lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[22rem_minmax(0,1fr)]",
        className,
      )}
    >
      <aside className="lg:sticky lg:top-20">{aside}</aside>
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
    </div>
  );
}

export type ProfileFact = { label: string; value: React.ReactNode };

/**
 * The card itself. On a phone or tablet it is the familiar banner: media beside
 * the name and the few facts that qualify it. From `lg` it stands upright in the
 * side column and gains `facts`, a small grid of figures (record, code, shirt).
 */
export function ProfileCard({
  media,
  title,
  meta,
  facts,
  children,
}: {
  media: React.ReactNode;
  title: React.ReactNode;
  meta?: React.ReactNode;
  /** Shown from `lg` only; below it the page shows the same figures elsewhere. */
  facts?: ProfileFact[];
  /** Anything that belongs under the facts, at every width. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-bg-elev p-5 shadow-e2 sm:p-6">
      <div className="flex flex-wrap items-center gap-4 lg:flex-col lg:items-start">
        {media}
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-title font-display break-words text-fg sm:text-display lg:text-title xl:text-display">
            {title}
          </h1>
          {meta ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body text-fg-muted">
              {meta}
            </div>
          ) : null}
        </div>
      </div>
      {facts && facts.length > 0 ? (
        <dl className="hidden grid-cols-3 gap-x-3 gap-y-3 border-t border-border pt-4 lg:grid">
          {facts.map((fact) => (
            <div key={fact.label} className="flex min-w-0 flex-col">
              <dt className="text-small text-fg-subtle">{fact.label}</dt>
              <dd className="text-stat font-display text-fg tabular-nums">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {children}
    </div>
  );
}
