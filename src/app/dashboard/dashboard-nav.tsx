"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { AUCTION_PROMO } from "@/features/auction/promo";
import { useOpenAuction } from "@/features/auction-live/client/use-open-auction";

const LINKS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/team", label: "Club branding" },
  { href: "/dashboard/squad", label: "Squad" },
  { href: "/dashboard/profile", label: "My profile" },
];

const AUCTION_LINK = { href: "/dashboard/auction", label: "Auction" };

/** One page for each thing a manager can do (D7). */
export function DashboardNav() {
  const pathname = usePathname();
  const { status } = useOpenAuction();
  const running = AUCTION_PROMO && (status === "live" || status === "paused");
  // While the auction runs it comes first; otherwise it stays last.
  const links = !AUCTION_PROMO ? LINKS : running ? [AUCTION_LINK, ...LINKS] : [...LINKS, AUCTION_LINK];

  return (
    <nav aria-label="Dashboard" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-border pb-3">
      {links.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-md px-3 py-2.5 text-body transition-colors",
              active
                ? "bg-bg-hover font-medium text-fg"
                : "text-fg-muted hover:bg-bg-elev hover:text-fg",
            )}
          >
            {link === AUCTION_LINK && running ? (
              <>
                <span className="size-2 rounded-full bg-danger" aria-hidden />
                <span className="sr-only">live</span>
              </>
            ) : null}
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
