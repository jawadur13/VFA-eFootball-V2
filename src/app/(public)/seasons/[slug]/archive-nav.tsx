"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { fadeStyle, useScrollRow } from "@/components/ui/use-scroll-row";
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
function useSection(slug: string): string {
  const pathname = usePathname();
  const base = `/seasons/${slug}`;
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  return rest.replace(/^\//, "").split("/")[0] ?? "";
}

/** The season switcher, which lives in the title row and keeps you on the same section. */
export function ArchiveSwitcher({ slug, seasons }: { slug: string; seasons: SeasonOption[] }) {
  return <SeasonSwitcher seasons={seasons} current={slug} section={useSection(slug)} />;
}

export function ArchiveNav({ slug }: { slug: string }) {
  const base = `/seasons/${slug}`;
  const current = useSection(slug);
  const { ref: navRef, fade, measure } = useScrollRow<HTMLElement>('[aria-current="page"]');

  return (
    <div className="border-b border-border pb-3">
      {/*
        The same three presentations as TabsList: a wrapping row on the wide
        website, one scrolling line on a phone, a segmented control in the app.
      */}
      <nav
        aria-label="Season sections"
        ref={navRef}
        onScroll={measure}
        style={fadeStyle(fade)}
        className={cn(
          "no-scrollbar relative flex flex-wrap gap-1",
          "phone:w-full phone:min-w-0 phone:flex-nowrap phone:overflow-x-auto",
          "app:w-fit app:max-w-full app:flex-nowrap app:overflow-x-auto app:rounded-xl app:bg-bg-raised app:p-1 app:phone:w-full",
        )}
      >
        {SECTIONS.map((section) => {
          const href = section.segment ? `${base}/${section.segment}` : base;
          const active = current === section.segment;
          return (
            <Link
              key={section.segment}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center justify-center rounded-md px-3 py-1.5 text-body whitespace-nowrap transition-colors pointer-coarse:min-h-11",
                "app:min-h-11 app:flex-1 app:rounded-lg",
                active
                  ? "bg-bg-hover font-medium text-fg app:bg-bg-elev app:shadow-e1"
                  : "text-fg-muted hover:bg-bg-elev hover:text-fg app:hover:bg-transparent",
              )}
            >
              {section.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
