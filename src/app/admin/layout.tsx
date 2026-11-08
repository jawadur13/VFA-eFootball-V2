import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin, can, type AdminCapability } from "@/server/auth";
import { SidebarNav, type NavGroup, type NavItem } from "@/components/sidebar-nav";
import { AdminMobileNav, AdminSectionName } from "@/components/admin-mobile-nav";
import { LogoutButton } from "@/components/logout-button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminChrome } from "./admin-chrome";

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
      { href: "/admin/auction", label: "Auction", icon: "auction", needs: ["auction.run"] },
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

/*
  Below lg: the drawer's button and the section's name, from the same groups
  the drawer lists. Who is signed in and Sign out move into the drawer.
*/
async function MobileNavSection() {
  const { groups, name } = await visibleNav();
  return (
    <>
      <AdminMobileNav
        groups={groups}
        footer={
          <>
            <span className="px-3 text-small text-fg-subtle">{name}</span>
            <LogoutButton />
          </>
        }
      />
      <AdminSectionName groups={groups} />
    </>
  );
}

function MobileNavFallback() {
  return (
    <>
      <Skeleton className="size-11 shrink-0" />
      <span className="text-subtitle font-display text-fg">VFA Admin</span>
    </>
  );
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
    <AdminChrome
      sidebar={
        <Suspense fallback={<NavSkeleton />}>
          <SidebarSection />
        </Suspense>
      }
      mobileNav={
        <Suspense fallback={<MobileNavFallback />}>
          <MobileNavSection />
        </Suspense>
      }
    >
      {children}
    </AdminChrome>
  );
}