"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  SeasonSwitcher,
  type SeasonOption,
} from "@/components/public/season/season-switcher";

const SECTIONS = [
  { segment: "", label: "Overview" },
  { segment: "competitions", label: "Competitions" },
  { segment: "standings", label: "Standings" },
  { segment: "results", label: "Results" },
  { segment: "stats", label: "Stats" },
];

/**
 * Sub-navigation for an archived season, plus the switcher.
 *
 * The section is read from the path so switching seasons keeps you on the same
 * page — going from Season 09's standings to Season 10's standings, not back to
 * an overview.
 */
export function ArchiveNav({
  slug,
  seasons,
}: {
  slug: string;
  seasons: SeasonOption[];
}) {
  const pathname = usePathname();
  const base = `/seasons/${slug}`;
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  const current = rest.replace(/^\//, "").split("/")[0] ?? "";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
      <nav className="flex flex-wrap gap-1">
        {SECTIONS.map((section) => {
          const href = section.segment ? `${base}/${section.segment}` : base;
          const active = current === section.segment;
          return (
            <Link
              key={section.segment}
              href={href}
              className={cn(
                "rounded-md px-3 py-1.5 text-body transition-colors",
                active
                  ? "bg-bg-hover font-medium text-fg"
                  : "text-fg-muted hover:bg-bg-elev hover:text-fg",
              )}
            >
              {section.label}
            </Link>
          );
        })}
      </nav>
      <SeasonSwitcher seasons={seasons} current={slug} section={current} />
    </div>
  );
}
