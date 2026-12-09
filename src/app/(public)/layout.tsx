import { JsonLd } from "@/components/json-ld";
import { organization, website } from "@/lib/structured-data";
import { Suspense } from "react";
import { PublicNav } from "@/components/public/public-nav";
import { WebHeaderFallback } from "@/components/web-shell/live-strip";
import { SiteFooter } from "@/components/public/site-footer";
import { InstallPrompt } from "@/components/public/install-prompt";
import { ChatWidgetLoader } from "@/components/public/chat/chat-widget-loader";
import { ScreenTitleProvider } from "@/components/app-shell/screen-title";
import { AppBar, AppBarFallback } from "@/components/app-shell/app-bar";
import { TabBar, TabBarFallback } from "@/components/app-shell/tab-bar";
import { ScreenTransition } from "@/components/app-shell/screen-transition";
import { SearchShortcut } from "@/components/public/search-shortcut";
import { ServerAuctionStatusProvider } from "@/features/auction-live/client/open-auction-status";
import { getOpenAuctionStatus } from "@/server/public/auction-status";
import { CrestThumbsProvider } from "@/components/public/crest-thumbs";
import { getCrestThumbs } from "@/server/public/crest-thumbs";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  /*
    Read once on the server and cached (docs/18, speed phases 2 and 3):
    - the auction badge's status (tag `auction`), so a visitor's browser only
      loads the Supabase client while an auction is open;
    - each crest's small copy (tag `teams`), so a badge loads ~10 KB instead of
      up to 211 KB.
  */
  const [auctionStatus, crestThumbs] = await Promise.all([getOpenAuctionStatus(), getCrestThumbs()]);
  return (
    <ServerAuctionStatusProvider status={auctionStatus}>
      <CrestThumbsProvider thumbs={crestThumbs}>
        <ScreenTitleProvider>
          {/*
            In the app shell the tab bar takes the bottom 64px plus the home
            indicator, or an 80px left rail on a landscape tablet (the content
            shifts right by it here). How much to clear at the bottom is
            --app-tabbar-h / --app-tabbar-offset, set on <html> in globals.css
            while the bar is on the page.
          */}
          <div data-public-shell="" className="flex min-h-dvh flex-col app:lg:landscape:pl-20">
            <JsonLd data={organization()} />
            <JsonLd data={website()} />
            {/* The whole navigation stands between the top of the page and its
                content; this is the way past it for anyone using a keyboard. */}
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-bg-elev focus:px-3 focus:py-2 focus:text-body focus:text-fg"
            >
              Skip to content
            </a>
            {/* The nav highlights the current section, which means reading the URL —
                request data. Suspending it lets the rest of the page prerender
                instead of the whole route going dynamic for a bold link. */}
            <Suspense fallback={<WebHeaderFallback />}>
              <PublicNav />
            </Suspense>
            {/* The installed app's bar instead (app: only). Same reason to suspend. */}
            <Suspense fallback={<AppBarFallback />}>
              <AppBar />
            </Suspense>
            {/*
              Full width: each page wraps itself in a PageContainer of its own kind
              (reading / data / dashboard, spec §5.3). `flex-1` holds the footer at
              the bottom of a short page.
            */}
            <main
              id="main"
              className="w-full flex-1 pt-6 pb-24 sm:pt-8 sm:pb-8 app:pb-[calc(var(--app-tabbar-offset,0px)_+_1.5rem)]"
            >
              {children}
            </main>
            <SiteFooter />
            {/*
              Public pages only. A manager or an admin reaches the site through here
              anyway, and an install nag over a half-entered result would be its own
              kind of rude.
            */}
            <InstallPrompt />
            {/*
              Same reasoning, and the same place. An assistant that knows the public
              league has nothing to say to somebody halfway through entering a result,
              and a floating button over the admin panel would only be in the way.
            */}
            <Suspense fallback={null}>
              <ChatWidgetLoader />
            </Suspense>
            <Suspense fallback={<TabBarFallback />}>
              <TabBar />
            </Suspense>
            {/* `/` and Ctrl+K open search, on a desktop. Renders nothing. */}
            <SearchShortcut />
            {/* App shell only: slides / fades #main between screens. Reads the pathname. */}
            <Suspense fallback={null}>
              <ScreenTransition />
            </Suspense>
          </div>
        </ScreenTitleProvider>
      </CrestThumbsProvider>
    </ServerAuctionStatusProvider>
  );
}
