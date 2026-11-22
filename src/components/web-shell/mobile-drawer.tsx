"use client";

import Link from "next/link";
import { Archive, Search } from "lucide-react";
import { rememberSubmittedSearch } from "@/lib/use-recent-searches";
import { cn, slugify } from "@/lib/utils";
import { LanguageToggle } from "@/components/public/language-toggle";
import { ThemeToggle } from "@/components/public/theme-toggle";
import { SeasonTr, Tr } from "@/components/public/tr";
import { AuctionLink } from "./auction-link";
import { SITE_GROUPS, type auctionEntry } from "./nav-model";

/** "Season 08 archive": Bangla names the season in Bangla digits. */
function ArchiveLabel({ label }: { label: string }) {
  const n = /(\d+)/.exec(label)?.[1];
  return n === undefined ? label : <SeasonTr plain={label} pattern="{season} archive" n={Number(n)} />;
}

/**
 * The phone menu, grouped as the footer is: Matches / Tables / The league,
 * two columns per group. One auction entry with its status; off-season the
 * season that just closed is pinned at the top.
 */
export function MobileDrawer({
  isActive,
  archive,
  auction,
}: {
  isActive: (href: string) => boolean;
  archive: { href: string; label: string } | null;
  auction: ReturnType<typeof auctionEntry> | null;
}) {
  return (
    <nav
      id="mobile-menu"
      aria-label="Main"
      className="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-border bg-bg px-4 pt-3 pb-6 md:hidden"
    >
      <form action="/search" role="search" onSubmit={rememberSubmittedSearch} className="relative mb-3">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle"
          aria-hidden="true"
        />
        <input
          type="search"
          name="q"
          placeholder="Search clubs, players, news"
          aria-label="Search the site"
          className="h-11 w-full rounded-md border border-input bg-transparent pl-9 text-base text-fg placeholder:text-fg-subtle focus-visible:border-ring"
        />
      </form>

      <div className="mb-3 flex flex-col gap-1">
        {archive ? (
          <Link
            href={archive.href}
            aria-current={isActive(archive.href) ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-2.5 rounded-md bg-bg-elev px-3 text-body font-medium text-fg",
              "focus-visible:outline-2 focus-visible:outline-ring",
            )}
          >
            <Archive className="size-4 shrink-0 text-accent-blue" aria-hidden="true" />
            <ArchiveLabel label={archive.label} />
          </Link>
        ) : null}
        {auction ? (
          <AuctionLink entry={auction} isActive={isActive} className="bg-bg-elev" />
        ) : null}
      </div>

      <div className="flex flex-col gap-3">
        {SITE_GROUPS.map((group) => (
          <section key={group.heading} aria-labelledby={`drawer-${slugify(group.heading)}`}>
            <h2
              id={`drawer-${slugify(group.heading)}`}
              className="px-3 pb-1 text-small font-medium tracking-wide text-fg-subtle uppercase"
            >
              <Tr en={group.heading} />
            </h2>
            <ul className="grid grid-cols-2 gap-x-1">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={isActive(link.href) ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center truncate rounded-md px-3 text-body",
                      "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                      isActive(link.href)
                        ? "bg-bg-hover font-medium text-fg"
                        : "text-fg-muted hover:bg-bg-elev hover:text-fg",
                    )}
                  >
                    <Tr en={link.label} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <Link
        href="/login"
        className="mt-4 flex min-h-11 items-center justify-center rounded-md border border-input px-3 text-body text-fg-body"
      >
        <Tr en="Login" />
      </Link>
      <LanguageToggle className="mt-2 w-full justify-center" />
      <ThemeToggle className="mt-2 w-full justify-center" />
    </nav>
  );
}
