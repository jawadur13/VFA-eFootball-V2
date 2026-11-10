import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tr } from "@/components/public/tr";
import type { Crumb } from "./nav-model";

/**
 * The trail on a detail page (spec §4.2), website only: the app has a back
 * button and a screen title instead, so this is `app:hidden`.
 *
 * Pages pass their crumbs after Home; the last one is the page itself and gets
 * `aria-current` rather than a link. Links are 24px tall, 44px on touch.
 */
export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  const trail: Crumb[] = [{ label: "Home", href: "/" }, ...items];
  return (
    <nav aria-label="Breadcrumb" className={cn("app:hidden", className)}>
      <ol className="flex flex-wrap items-center gap-x-1 text-small text-fg-subtle">
        {trail.map((crumb, index) => {
          const last = index === trail.length - 1;
          return (
            <li key={`${index}-${crumb.label}`} className="flex min-w-0 items-center gap-1">
              {index > 0 ? (
                <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
              ) : null}
              {last || !crumb.href ? (
                <span
                  aria-current={last ? "page" : undefined}
                  className="block max-w-[16rem] truncate py-0.5 text-fg-muted sm:max-w-[32rem]"
                >
                  {index === 0 ? <Tr en={crumb.label} /> : crumb.label}
                </span>
              ) : (
                <Link
                  href={crumb.href}
                  className="flex min-h-6 items-center rounded-sm transition-colors hover:text-fg hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                >
                  {index === 0 ? <Tr en={crumb.label} /> : crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
