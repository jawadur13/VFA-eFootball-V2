import Image from "next/image";
import Link from "next/link";
import {
  LayoutDashboard,
  Shield,
  Users,
  UserCog,
  Trophy,
  CalendarDays,
  BarChart3,
  Newspaper,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { SidebarNav, type NavItem } from "@/components/sidebar-nav";
import { LogoutButton } from "@/components/logout-button";

const items: NavItem[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/teams", label: "Teams" },
  { href: "/admin/players", label: "Players" },
  { href: "/admin/managers", label: "Managers" },
  { href: "/admin/competitions", label: "Competitions" },
  { href: "/admin/weeks", label: "Weekly schedule" },
  { href: "/admin/stats", label: "Leaderboards" },
  { href: "/admin/news", label: "News" },
  { href: "/admin/season", label: "Season" },
];

const icons: Record<string, LucideIcon> = {
  "/admin": LayoutDashboard,
  "/admin/teams": Shield,
  "/admin/players": Users,
  "/admin/managers": UserCog,
  "/admin/competitions": Trophy,
  "/admin/weeks": CalendarDays,
  "/admin/stats": BarChart3,
  "/admin/news": Newspaper,
  "/admin/season": RotateCcw,
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireAdmin();

  return (
    <div className="flex min-h-svh">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-4 md:flex">
        <Link href="/admin" className="mb-6 flex items-center gap-2 px-2">
          <Image
            src="/logos/VFA_logo.png"
            alt="VFA"
            width={32}
            height={32}
          />
          <span className="font-display text-lg font-bold text-fg">
            VFA Admin
          </span>
        </Link>
        <SidebarNav items={items} icons={icons} />
        <div className="mt-auto flex flex-col gap-2 border-t border-sidebar-border pt-3">
          <span className="px-3 text-xs text-fg-subtle">
            {profile.display_name}
          </span>
          <LogoutButton />
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border px-6 md:hidden">
          <span className="font-display font-bold text-fg">VFA Admin</span>
          <LogoutButton />
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
