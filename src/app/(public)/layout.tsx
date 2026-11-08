import { JsonLd } from "@/components/json-ld";
import { organization, website } from "@/lib/structured-data";
import { Suspense } from "react";
import { PublicNav } from "@/components/public/public-nav";
import { SiteFooter } from "@/components/public/site-footer";
import { InstallPrompt } from "@/components/public/install-prompt";
import { ChatWidgetLoader } from "@/components/public/chat/chat-widget-loader";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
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
      <Suspense fallback={<div className="h-14 border-b border-border bg-bg" />}>
        <PublicNav />
      </Suspense>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:pt-8 sm:pb-8">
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
    </div>
  );
}
