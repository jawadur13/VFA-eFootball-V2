"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { AuctionNavLink } from "@/features/auction/promo-links";
import { SITE_GROUPS, type auctionEntry } from "./nav-model";

const ALL_LINKS = SITE_GROUPS.flatMap((group) => group.links);

/** The phone menu: every link, flat, in two columns. */
export function MobileDrawer({
  isActive,
}: {
  isActive: (href: string) => boolean;
  archive: { href: string; label: string } | null;
  auction: ReturnType<typeof auctionEntry> | null;
}) {
  return (
    <nav
      id="mobile-menu"
      aria-label="Main"
      className="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-border bg-bg px-4 py-3 md:hidden"
    >
      <form action="/search" role="search" className="relative mb-4">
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
      <AuctionNavLink variant="drawer" />
      <div className="grid grid-cols-2 gap-1">
        {ALL_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive(link.href) ? "page" : undefined}
            className={cn(
              "truncate rounded-md px-3 py-2.5 text-body",
              isActive(link.href)
                ? "bg-bg-hover font-medium text-fg"
                : "text-fg-muted hover:bg-bg-elev hover:text-fg",
            )}
          >
            {link.label}
          </Link>
        ))}
      </div>
      <Link
        href="/login"
        className="mt-3 block rounded-md border border-input px-3 py-2.5 text-center text-body text-fg-body"
      >
        Login
      </Link>
    </nav>
  );
}
