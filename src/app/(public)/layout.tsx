import { Suspense } from "react";
import { PublicNav } from "@/components/public/public-nav";
import { SiteFooter } from "@/components/public/site-footer";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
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
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
