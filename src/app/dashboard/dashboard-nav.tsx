"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { AUCTION_PROMO } from "@/features/auction/promo";

const LINKS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/team", label: "Club branding" },
  { href: "/dashboard/squad", label: "Squad" },
  { href: "/dashboard/profile", label: "My profile" },
  ...(AUCTION_PROMO ? [{ href: "/dashboard/auction", label: "Auction" }] : []),
];

/** One page for each thing a manager can do (D7). */
export function DashboardNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-border pb-3">
      {LINKS.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-body transition-colors",
              active
                ? "bg-bg-hover font-medium text-fg"
                : "text-fg-muted hover:bg-bg-elev hover:text-fg",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
