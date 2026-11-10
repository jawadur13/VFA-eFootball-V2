import Image from "next/image";
import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";
import { ConsoleOfflineTop } from "@/components/console-offline-top";

/**
 * The admin panel's frame: the lg sidebar, the header below lg, and the main
 * column. Who is signed in decides what the nav lists, so the layout passes
 * the nav in as slots (already suspended) — and the frame itself needs no
 * session, so it renders straight away.
 */
export function AdminChrome({
  sidebar,
  mobileNav,
  children,
}: {
  /** The sidebar's nav and account block, under the wordmark. */
  sidebar: React.ReactNode;
  /** Below lg: the drawer button and the section's name. */
  mobileNav: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh">
      <ConsoleOfflineTop />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-bg-elev focus:px-3 focus:py-2 focus:text-body focus:text-fg"
      >
        Skip to content
      </a>
      {/*
        The sidebar scrolls on its own, and stays put while the page moves.

        Without `h-svh` it inherits the row's height — the whole document — and
        `sticky` has nothing to do, because an element as tall as its container
        never needs to move. So: exactly one viewport tall, pinned to the top,
        and `self-start` because the row would otherwise stretch it back.

        The scrolling happens one level in, around the nav — see
        `SidebarSection`. `overflow-hidden` here so nothing escapes the frame.

        Below `lg` none of this applies: the sidebar is not rendered at all and
        the header above the content carries the drawer instead.

        Safe areas on every edge: the status bar and home indicator top and
        bottom, and a landscape phone's notch on the left or right.
      */}
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col self-start overflow-hidden border-r border-sidebar-border bg-sidebar pt-safe pr-3 pb-safe pl-[max(0.75rem,env(safe-area-inset-left))] [--pb-safe-min:1rem] [--pt-safe-min:1rem] lg:flex">
        <Link href="/admin" className="mb-6 flex items-center gap-2 px-2">
          <Image src="/logos/VFA_logo.webp" alt="VFA" width={32} height={32} />
          <span className="text-subtitle font-display text-fg">VFA Admin</span>
        </Link>
        {sidebar}
      </aside>

      {/*
        `min-w-0` is what stops the admin scrolling sideways on a phone.

        This column is an item in the row above, and a flex item's `min-width`
        defaults to `auto` — it refuses to shrink below its content. So one wide
        table, or one long unbreakable string, pushed the whole column past the
        viewport and took the page with it: seven admin screens scrolled
        sideways, /admin/matches by 511px.
      */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/*
          Below lg, the header: the drawer's button and the section's name
          (A21). In the website, "VFA Admin" over the section, and Sign out
          on a tablet (on a phone it is in the drawer). In the installed app
          it is the app bar — the section is the title, it stays put while
          the page scrolls, and Sign out is in the drawer. There is no tab bar
          on admin routes: the panel is its own place.
        */}
        <header
          data-console-header="admin"
          className="inset-top-safe flex shrink-0 flex-col border-b border-border lg:hidden app:sticky app:top-0 app:z-40 app:bg-bg/95 app:backdrop-blur"
        >
          <div className="flex h-14 items-center justify-between gap-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] app:h-(--app-bar-h) app:pr-[max(0.375rem,env(safe-area-inset-right))] app:pl-[max(0.375rem,env(safe-area-inset-left))]">
            <div className="flex min-w-0 items-center gap-1">{mobileNav}</div>
            <div className="hidden shrink-0 web:md:block">
              <LogoutButton />
            </div>
          </div>
        </header>
        <main
          id="main"
          className="flex-1 pt-4 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] sm:pt-6 sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pl-[max(1.5rem,env(safe-area-inset-left))]"
        >
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
