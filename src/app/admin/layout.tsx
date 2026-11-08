import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin, can, type AdminCapability } from "@/server/auth";
import { SidebarNav, type NavGroup, type NavItem } from "@/components/sidebar-nav";
import { AdminMobileNav } from "@/components/admin-mobile-nav";
import { LogoutButton } from "@/components/logout-button";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: { template: "%s — VFA Admin", default: "VFA Admin" },
  robots: { index: false, follow: false },
};

/**
 * The sidebar shows only what this admin can actually open (spec 11 §2.3), so
 * nobody clicks into a screen that will refuse them. `needs: null` means any
 * admin may see it.
 *
 * Grouped rather than a flat list of thirteen: what you touch on a match day,
 * who is in the league, and the things you set up once. Empty groups disappear,
 * so an admin with one capability sees one heading, not three.
 */
type NavEntry = NavItem & { needs: AdminCapability[] | null };

const NAV: { title: string; items: NavEntry[] }[] = [
  {
    title: "Match day",
    items: [
      { href: "/admin", label: "Overview", icon: "overview", needs: null },
      {
        href: "/admin/matches",
        label: "Matches",
        icon: "matches",
        needs: ["results.enter", "fixtures.manage", "gameweeks.manage"],
      },
      {
        href: "/admin/gameweeks",
        label: "Gameweeks",
        icon: "weeks",
        needs: ["gameweeks.manage"],
      },
      {
        href: "/admin/standings",
        label: "Standings",
        icon: "standings",
        needs: ["standings.resolve", "standings.adjust"],
      },
      { href: "/admin/stats", label: "Leaderboards", icon: "stats", needs: null },
      // Player of the week and player of the tournament. Its own page rather
      // than a corner of the Gameweeks one, because that page belongs to
      // `gameweeks.manage` and these awards belong to whoever enters results.
      {
        href: "/admin/awards",
        label: "Awards",
        icon: "awards",
        needs: ["results.enter"],
      },
    ],
  },
  {
    title: "The league",
    items: [
      { href: "/admin/teams", label: "Teams", icon: "teams", needs: ["teams.manage"] },
      {
        href: "/admin/players",
        label: "Players",
        icon: "players",
        needs: ["players.manage"],
      },
      {
        href: "/admin/managers",
        label: "Managers",
        icon: "managers",
        needs: ["managers.manage"],
      },
      {
        href: "/admin/competitions",
        label: "Competitions",
        icon: "competitions",
        needs: ["competitions.manage"],
      },
    ],
  },
  {
    title: "Setup",
    items: [
      { href: "/admin/news", label: "News", icon: "news", needs: ["news.manage"] },
      { href: "/admin/rules", label: "Rulebook", icon: "rules", needs: ["rules.manage"] },
      {
        href: "/admin/seasons",
        label: "Seasons",
        icon: "season",
        needs: ["season.manage"],
      },
      { href: "/admin/auction", label: "Auction", icon: "season", needs: ["auction.run"] },
      {
        href: "/admin/admins",
        label: "Admins",
        icon: "admins",
        needs: ["admins.manage"],
      },
      // Behind the same capability the database's own read policy asks for,
      // so the page and Postgres agree on who may read the log.
      {
        href: "/admin/audit",
        label: "Activity log",
        icon: "audit",
        needs: ["admins.manage"],
      },
      /*
        Its own capability rather than `admins.manage`. What visitors typed,
        with an address beside it, is a different kind of trust from the list of
        who may edit a scoreline — and the person who should read one need not
        be the person who may read the other.
      */
      {
        href: "/admin/chat",
        label: "Assistant",
        icon: "chat",
        needs: ["chat.read"],
      },
    ],
  },
];

/** What this particular admin may open, with empty groups dropped. */
async function visibleNav(): Promise<{ groups: NavGroup[]; name: string }> {
  const actor = await requireAdmin();
  const groups = NAV.map((group) => ({
    title: group.title,
    items: group.items
      .filter(
        (item) =>
          item.needs === null || item.needs.some((capability) => can(actor, capability)),
      )
      .map(({ href, label, icon }) => ({ href, label, icon })),
  })).filter((group) => group.items.length > 0);

  return { groups, name: actor.displayName };
}

/**
 * The chrome is split from the shell because it depends on who is signed in,
 * which is request data. Suspending it lets the frame render immediately
 * instead of the whole admin area waiting on a session lookup.
 */
async function SidebarSection() {
  const { groups, name } = await visibleNav();
  return (
    <>
      {/*
        The nav scrolls, not the sidebar.

        `mt-auto` on the block below only pushes it to the bottom while there is
        spare room; once the nav is taller than the screen it stops working and
        the account block falls off the end. Making the *nav* the scrolling part
        keeps the wordmark at the top and sign-out at the bottom where they can
        always be reached, and leaves the scrollbar on the one thing that needs
        it. `min-h-0` because a flex child will not shrink below its content
        without it, which is the whole reason the overflow would never engage.
      */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <SidebarNav groups={groups} />
      </div>
      <div className="mt-4 flex shrink-0 flex-col gap-2 border-t border-sidebar-border pt-3">
        <span className="px-3 text-small text-fg-subtle">{name}</span>
        <LogoutButton />
      </div>
    </>
  );
}

async function MobileNavSection() {
  const { groups } = await visibleNav();
  return <AdminMobileNav groups={groups} />;
}

function NavSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      {Array.from({ length: 8 }).map((_, index) => (
        <Skeleton key={index} className="h-8 w-full" />
      ))}
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh">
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
      */}
      <aside className="hidden w-60 shrink-0 flex-col self-start sticky top-0 h-svh overflow-hidden border-r border-sidebar-border bg-sidebar px-3 py-4 pt-safe lg:flex">
        <Link href="/admin" className="mb-6 flex items-center gap-2 px-2">
          <Image src="/logos/VFA_logo.webp" alt="VFA" width={32} height={32} />
          <span className="text-subtitle font-display text-fg">VFA Admin</span>
        </Link>
        <Suspense fallback={<NavSkeleton />}>
          <SidebarSection />
        </Suspense>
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
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4 inset-top-safe lg:hidden">
          <div className="flex items-center gap-2">
            <Suspense fallback={<Skeleton className="size-9" />}>
              <MobileNavSection />
            </Suspense>
            <span className="text-subtitle font-display text-fg">VFA Admin</span>
          </div>
          <LogoutButton />
        </header>
        <main id="main" className="flex-1 p-4 sm:p-6">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
