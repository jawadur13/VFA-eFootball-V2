"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { AUCTION_PROMO } from "@/features/auction/promo";
import { useOpenAuction } from "@/features/auction-live/client/use-open-auction";
import { ScreenTitle } from "@/components/app-shell/screen-title";
import { DASHBOARD_AUCTION, DASHBOARD_SECTIONS, dashboardTitle } from "./sections";

/**
 * One page for each thing a manager can do (D7).
 *
 * In the website, a row of tabs under the header. In the installed app
 * (spec §4.3), a segmented control under the app bar: a track with the
 * current page raised, scrolling sideways if it has to, labels shortened to
 * the app bar's titles. It also names the screen for the app bar.
 */
export function DashboardNav() {
  const pathname = usePathname();
  const { status } = useOpenAuction();
  const running = AUCTION_PROMO && (status === "live" || status === "paused");
  // While the auction runs it comes first; otherwise it stays last.
  const links = !AUCTION_PROMO
    ? DASHBOARD_SECTIONS
    : running
      ? [DASHBOARD_AUCTION, ...DASHBOARD_SECTIONS]
      : [...DASHBOARD_SECTIONS, DASHBOARD_AUCTION];

  return (
    <>
      <ScreenTitle title={dashboardTitle(pathname)} />
      <nav
        aria-label="Dashboard"
        className={cn(
          "no-scrollbar flex gap-1 overflow-x-auto border-b border-border pb-3 short:pb-1",
          // `app:short:pb-0.5` restates the track's padding so the website's `short:pb-1` can't win in the app.
          "app:gap-0.5 app:rounded-xl app:border-b-0 app:bg-bg-elev app:p-0.5 app:short:pb-0.5",
        )}
      >
        {links.map((link) => {
          const active = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 shrink-0 items-center gap-2 rounded-md px-3 py-2.5 text-body whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                "app:flex-1 app:justify-center app:rounded-lg app:py-2",
                active
                  ? "bg-bg-hover font-medium text-fg app:bg-bg-raised app:shadow-e1"
                  : "text-fg-muted hover:bg-bg-elev hover:text-fg app:hover:bg-bg-hover",
              )}
            >
              {link === DASHBOARD_AUCTION && running ? (
                <>
                  <span className="size-2 shrink-0 rounded-full bg-danger" aria-hidden />
                  <span className="sr-only">live</span>
                </>
              ) : null}
              <span className="app:hidden">{link.label}</span>
              <span className="hidden app:inline">{link.title}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
