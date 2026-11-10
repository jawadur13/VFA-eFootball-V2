"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Ellipsis, Gavel, House, ListOrdered, Shield, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useShell } from "@/lib/use-shell";
import { Tr } from "@/components/public/tr";
import { useOpenAuction } from "@/features/auction-live/client/use-open-auction";
import { activeTab, appTabs, type TabId } from "./titles";

const ICONS: Record<TabId, LucideIcon> = {
  home: House,
  matches: CalendarDays,
  tables: ListOrdered,
  clubs: Shield,
  auction: Gavel,
  more: Ellipsis,
};

/** Statuses during which Auction takes Clubs' tab (owner's decision). */
const OPEN = new Set(["setup", "live", "paused"]);

/*
  Geometry. Unprefixed classes are the bottom bar; `app:lg:landscape:` (written out in
  full, so Tailwind finds the classes) turns it
  into an 80px left rail on a tablet held sideways (the layout shifts its
  content right by the same amount). Hidden outside the app shell.
*/

/** The path is the tab's own root screen (ignoring a trailing slash). */
function exact(pathname: string | null, href: string): boolean {
  if (pathname === null) return false;
  return (pathname.replace(/\/+$/, "") || "/") === href;
}

function TabList({ pathname, auctionOpen }: { pathname: string | null; auctionOpen: boolean }) {
  const active = pathname === null ? null : activeTab(pathname, auctionOpen);
  return (
    <nav
      aria-label="App"
      // Read by globals.css (:has) to set --app-tabbar-h / --app-tabbar-offset.
      data-app-tabbar=""
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 hidden border-t border-border bg-bg/95 pb-safe backdrop-blur app:block",
        "app:lg:landscape:top-0 app:lg:landscape:right-auto app:lg:landscape:w-20 app:lg:landscape:border-t-0 app:lg:landscape:border-r app:lg:landscape:pt-safe app:lg:landscape:pb-0",
      )}
    >
      <ul className={cn("flex h-16", "app:lg:landscape:h-auto app:lg:landscape:flex-col app:lg:landscape:gap-1 app:lg:landscape:pt-2")}>
        {appTabs(auctionOpen).map((tab) => {
          const Icon = ICONS[tab.id];
          const on = tab.id === active;
          return (
            <li key={tab.id} className={cn("flex-1", "app:lg:landscape:flex-none")}>
              <Link
                href={tab.href}
                // "page" only on the tab's own screen; inside its section, "true".
                aria-current={on ? (exact(pathname, tab.href) ? "page" : "true") : undefined}
                className={cn(
                  "relative flex h-full min-h-11 flex-col items-center justify-center gap-0.5 text-small transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                  "app:lg:landscape:h-16",
                  on ? "font-medium text-accent-blue" : "text-fg-muted hover:text-fg",
                )}
              >
                {on ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-accent-blue",
                      "app:lg:landscape:top-1/2 app:lg:landscape:left-0 app:lg:landscape:h-8 app:lg:landscape:w-0.5 app:lg:landscape:translate-x-0 app:lg:landscape:-translate-y-1/2",
                    )}
                  />
                ) : null}
                <span className="relative">
                  <Icon className="size-6" aria-hidden="true" />
                  {tab.id === "auction" ? (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-1 size-2.5 rounded-full bg-danger ring-2 ring-bg"
                    />
                  ) : null}
                </span>
                <span>
                  <Tr en={tab.label} />
                </span>
                {tab.id === "auction" ? <span className="sr-only"> (open now)</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Only the app shell subscribes to the auction's status; the website never shows the bar. */
function LiveTabList({ pathname }: { pathname: string }) {
  const { status } = useOpenAuction();
  return <TabList pathname={pathname} auctionOpen={status !== null && OPEN.has(status)} />;
}

/**
 * The installed app's bottom tab bar (spec §4.3): Home · Matches · Tables ·
 * Clubs · More, with Auction (and a live dot) in Clubs' place while an
 * auction is open. `app:` only.
 */
export function TabBar() {
  const pathname = usePathname();
  const shell = useShell();
  return shell === "app" ? (
    <LiveTabList pathname={pathname} />
  ) : (
    <TabList pathname={pathname} auctionOpen={false} />
  );
}

/** The bar without an active tab, while the pathname is not yet known. */
export function TabBarFallback() {
  return <TabList pathname={null} auctionOpen={false} />;
}
