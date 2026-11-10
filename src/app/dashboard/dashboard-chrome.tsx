import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { ConsoleOfflineTop } from "@/components/console-offline-top";
import { ScreenTitleProvider } from "@/components/app-shell/screen-title";
import { AppBar, AppBarFallback } from "@/components/app-shell/app-bar";
import { TabBar, TabBarFallback } from "@/components/app-shell/tab-bar";
import { DashboardNav } from "./dashboard-nav";

/*
  The manager dashboard's frame, in two presentations (spec §4.3):

  - Website: the VFA Manager header, then the dashboard's tabs.
  - Installed app: "My club" is a screen like any other — the app bar (the
    page's title, Back to More), the dashboard's pages as a segmented control
    under it, and the bottom tab bar so a manager can leave. Sign out lives on
    the More screen's Account group there. The tab bar also sets
    --app-tabbar-offset on <html>, which is what lifts the auction's bid bar
    above it on /dashboard/auction.

  On a short screen (a phone held sideways) the chrome is squeezed: at most
  about 120px above the content in either shell, and the page's h1 a step
  smaller.

  `account` is the header's right-hand side (who is signed in, Sign out):
  request data, so the layout passes it in and the frame needs no session.
*/
export function DashboardChrome({
  account,
  children,
}: {
  account: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <ScreenTitleProvider>
      <ConsoleOfflineTop />
      <div className="flex min-h-svh flex-col app:lg:landscape:pl-20">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-bg-elev focus:px-3 focus:py-2 focus:text-body focus:text-fg"
        >
          Skip to content
        </a>
        <header
          data-console-header="dashboard"
          className="inset-top-safe flex h-auto min-h-14 items-center justify-between border-b border-border bg-brand pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] short:min-h-12 sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] app:hidden"
        >
          <Link href="/dashboard" className="flex min-h-11 items-center gap-2">
            <Image src="/logos/VFA_logo.webp" alt="VFA" width={28} height={28} />
            <span className="text-subtitle font-display text-fg">VFA Manager</span>
          </Link>
          <div className="flex items-center gap-3">{account}</div>
        </header>
        {/* The app's bar instead (app: only). It reads the URL, so it suspends. */}
        <Suspense fallback={<AppBarFallback />}>
          <AppBar />
        </Suspense>
        {/*
          Each shell's spacing under its own variant, so a breakpoint in one
          never competes with a height query in the other. `!` on the short
          value: a phone held sideways is wider than `sm` and still short.
          The tab bar's offset already includes the home indicator.
        */}
        <div
          className={cn(
            "mx-auto w-full max-w-4xl flex-1",
            "pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))]",
            "web:pt-4 web:pb-[max(1rem,env(safe-area-inset-bottom))] web:sm:pt-6 web:sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] web:short:pt-2!",
            "app:pt-3 app:pb-[calc(var(--app-tabbar-offset,0px)+1.5rem)] app:short:pt-1.5",
          )}
        >
          <DashboardNav />
          <main
            id="main"
            className="web:mt-6 web:short:mt-3 app:mt-4 app:short:mt-2 short:[&_h1]:text-title!"
          >
            {children}
          </main>
        </div>
        <Suspense fallback={<TabBarFallback />}>
          <TabBar />
        </Suspense>
      </div>
    </ScreenTitleProvider>
  );
}
