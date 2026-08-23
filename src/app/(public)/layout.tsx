import Link from "next/link";
import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { PublicNav } from "@/components/public/public-nav";

/**
 * The copyright year.
 *
 * Under Cache Components, reading the clock in a server component is an error
 * unless the scope is cached — otherwise a prerendered page would freeze
 * whatever year it was built in. A day-long cache is the honest lifetime for
 * something that changes once a year.
 */
async function Year() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col">
      {/* Ten nav links stand between the top of the page and its content;
          this is the way past them for anyone using a keyboard. */}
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
      <footer className="border-t border-border bg-bg-elev">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-body text-fg-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <Year /> Virtual Football Alliance. All
            rights reserved.
          </p>
          <div className="flex gap-4">
            <Link href="/rules" className="hover:text-fg">
              Rules
            </Link>
            <Link href="/competitions" className="hover:text-fg">
              Competitions
            </Link>
            <Link href="/login" className="hover:text-fg">
              Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
