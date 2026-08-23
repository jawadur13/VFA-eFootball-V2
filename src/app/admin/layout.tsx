import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin, can, type AdminCapability } from "@/server/auth";
import { SidebarNav, type NavItem } from "@/components/sidebar-nav";
import { AdminMobileNav } from "@/components/admin-mobile-nav";
import { LogoutButton } from "@/components/logout-button";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * The sidebar shows only what this admin can actually open (spec 11 §2.3), so
 * nobody clicks into a screen that will refuse them. `needs: null` means any
 * admin may see it.
 */
const NAV: (NavItem & { needs: AdminCapability[] | null })[] = [
  { href: "/admin", label: "Overview", icon: "overview", needs: null },
  { href: "/admin/teams", label: "Teams", icon: "teams", needs: ["teams.manage"] },
  { href: "/admin/players", label: "Players", icon: "players", needs: ["players.manage"] },
  { href: "/admin/managers", label: "Managers", icon: "managers", needs: ["managers.manage"] },
  {
    href: "/admin/competitions",
    label: "Competitions",
    icon: "competitions",
    needs: ["competitions.manage"],
  },
  {
    href: "/admin/matches",
    label: "Matches",
    icon: "matches",
    needs: ["results.enter", "fixtures.manage", "gameweeks.manage"],
  },
  { href: "/admin/gameweeks", label: "Gameweeks", icon: "weeks", needs: ["gameweeks.manage"] },
  { href: "/admin/stats", label: "Leaderboards", icon: "stats", needs: null },
  {
    href: "/admin/standings",
    label: "Standings",
    icon: "standings",
    needs: ["standings.resolve", "standings.adjust"],
  },
  { href: "/admin/news", label: "News", icon: "news", needs: ["news.manage"] },
  { href: "/admin/rules", label: "Rulebook", icon: "rules", needs: ["rules.manage"] },
  { href: "/admin/seasons", label: "Seasons", icon: "season", needs: ["season.manage"] },
  { href: "/admin/admins", label: "Admins", icon: "admins", needs: ["admins.manage"] },
];

/** What this particular admin may open. */
async function visibleNav(): Promise<{ items: NavItem[]; name: string }> {
  const actor = await requireAdmin();
  return {
    items: NAV.filter(
      (item) => item.needs === null || item.needs.some((capability) => can(actor, capability)),
    ).map(({ href, label, icon }) => ({ href, label, icon })),
    name: actor.displayName,
  };
}

/**
 * The chrome is split from the shell because it depends on who is signed in,
 * which is request data. Suspending it lets the frame render immediately
 * instead of the whole admin area waiting on a session lookup.
 */
async function SidebarSection() {
  const { items, name } = await visibleNav();
  return (
    <>
      <SidebarNav items={items} />
      <div className="mt-auto flex flex-col gap-2 border-t border-sidebar-border pt-3">
        <span className="px-3 text-xs text-fg-subtle">{name}</span>
        <LogoutButton />
      </div>
    </>
  );
}

async function MobileNavSection() {
  const { items } = await visibleNav();
  return <AdminMobileNav items={items} />;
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
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-bg-elev focus:px-3 focus:py-2 focus:text-sm focus:text-fg"
      >
        Skip to content
      </a>
      <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-4 md:flex">
        <Link href="/admin" className="mb-6 flex items-center gap-2 px-2">
          <Image src="/logos/VFA_logo.webp" alt="VFA" width={32} height={32} />
          <span className="font-display text-lg font-bold text-fg">VFA Admin</span>
        </Link>
        <Suspense fallback={<NavSkeleton />}>
          <SidebarSection />
        </Suspense>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border px-4 md:hidden">
          <div className="flex items-center gap-2">
            <Suspense fallback={<Skeleton className="size-9" />}>
              <MobileNavSection />
            </Suspense>
            <span className="font-display font-bold text-fg">VFA Admin</span>
          </div>
          <LogoutButton />
        </header>
        <main id="main" className="flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
