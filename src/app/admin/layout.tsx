import Image from "next/image";
import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { SidebarNav, type NavItem } from "@/components/sidebar-nav";
import { AdminMobileNav } from "@/components/admin-mobile-nav";
import { LogoutButton } from "@/components/logout-button";

const items: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "overview" },
  { href: "/admin/teams", label: "Teams", icon: "teams" },
  { href: "/admin/players", label: "Players", icon: "players" },
  { href: "/admin/managers", label: "Managers", icon: "managers" },
  { href: "/admin/competitions", label: "Competitions", icon: "competitions" },
  { href: "/admin/matches", label: "Matches", icon: "matches" },
  { href: "/admin/gameweeks", label: "Gameweeks", icon: "weeks" },
  { href: "/admin/stats", label: "Leaderboards", icon: "stats" },
  { href: "/admin/news", label: "News", icon: "news" },
  { href: "/admin/seasons", label: "Seasons", icon: "season" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await requireAdmin();

  return (
    <div className="flex min-h-svh">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-4 md:flex">
        <Link href="/admin" className="mb-6 flex items-center gap-2 px-2">
          <Image
            src="/logos/VFA_logo.webp"
            alt="VFA"
            width={32}
            height={32}
          />
          <span className="font-display text-lg font-bold text-fg">
            VFA Admin
          </span>
        </Link>
        <SidebarNav items={items} />
        <div className="mt-auto flex flex-col gap-2 border-t border-sidebar-border pt-3">
          <span className="px-3 text-xs text-fg-subtle">
            {actor.displayName}
          </span>
          <LogoutButton />
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border px-4 md:hidden">
          <div className="flex items-center gap-2">
            <AdminMobileNav items={items} />
            <span className="font-display font-bold text-fg">VFA Admin</span>
          </div>
          <LogoutButton />
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
