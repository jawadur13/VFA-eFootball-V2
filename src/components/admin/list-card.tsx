import type { ReactNode } from "react";
import { Surface } from "@/components/ui/surface";

/**
 * One row of an admin list, as a phone card (`ResponsiveTable`'s `renderCard`).
 *
 * The name first and in full — it wraps rather than truncating, since on a
 * phone it is the only way to tell two rows apart — then one line of detail,
 * then the row's actions with room to tap them.
 */
export function ListCard({
  title,
  badge,
  meta,
  actions,
}: {
  title: ReactNode;
  badge?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <Surface pad="sm" className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="break-words font-medium text-fg">{title}</p>
          {meta ? <p className="text-small break-words text-fg-muted">{meta}</p> : null}
        </div>
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </div>
      {actions ? (
        <div className="-mx-1 flex flex-wrap items-center gap-1">{actions}</div>
      ) : null}
    </Surface>
  );
}
