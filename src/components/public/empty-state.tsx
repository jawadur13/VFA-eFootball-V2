import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

type EmptyStateLink = { href: string; label: React.ReactNode };

/**
 * The one empty state, used across the public site and the admin console.
 *
 * `data-empty` is there so a check can tell "nothing matched" from "the filter
 * was ignored and everything came back". Those two look identical from the
 * outside otherwise, and the second is how a broken filter goes unnoticed.
 *
 * Two forms:
 *   * just `children` — the one-line message it has always been, a `<p>`;
 *   * with a `title` — a surface with an icon, the title, the message as the
 *     body, and up to two ways out (`action`, then `secondary`). An empty
 *     screen that only says "nothing here" leaves you nowhere to go; this one
 *     says what would fill it and links to it.
 */
export function EmptyState({
  children,
  className,
  icon: Icon,
  title,
  action,
  secondary,
}: {
  children?: React.ReactNode;
  className?: string;
  icon?: LucideIcon;
  title?: React.ReactNode;
  action?: EmptyStateLink;
  secondary?: EmptyStateLink;
}) {
  if (!title) {
    return (
      <p
        data-empty="true"
        className={cn(
          "rounded-xl bg-bg-elev p-8 text-center text-body text-fg-muted shadow-e1",
          className,
        )}
      >
        {children}
      </p>
    );
  }

  /*
    Type roles sit on the inner elements, not on the surface: `cn` is
    tailwind-merge, which reads `text-body` and `text-fg-muted` as the same
    group and keeps only the last.
  */
  return (
    <Surface
      data-empty="true"
      pad="none"
      className={cn("flex flex-col items-center gap-3 p-8 text-center", className)}
    >
      {Icon ? <Icon aria-hidden="true" className="size-8 text-fg-subtle" /> : null}
      <p className="text-subtitle font-display text-fg">{title}</p>
      {children ? (
        <div className="max-w-prose text-body text-fg-muted">{children}</div>
      ) : null}
      {action || secondary ? (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          {action ? (
            <Button asChild className="h-11 px-5">
              <Link href={action.href}>{action.label}</Link>
            </Button>
          ) : null}
          {secondary ? (
            <Button asChild variant="ghost" className="h-11 px-5">
              <Link href={secondary.href}>{secondary.label}</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
    </Surface>
  );
}
