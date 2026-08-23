"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Shield,
  Users,
  UserCog,
  Trophy,
  Swords,
  CalendarDays,
  BarChart3,
  Newspaper,
  BookText,
  ListOrdered,
  RotateCcw,
  KeyRound,
  type LucideIcon,
} from "lucide-react";

export type NavIcon =
  | "overview"
  | "teams"
  | "players"
  | "managers"
  | "competitions"
  | "matches"
  | "weeks"
  | "stats"
  | "standings"
  | "news"
  | "rules"
  | "season"
  | "admins";

export type NavItem = {
  href: string;
  label: string;
  icon?: NavIcon;
};

const ICONS: Record<NavIcon, LucideIcon> = {
  overview: LayoutDashboard,
  teams: Shield,
  players: Users,
  managers: UserCog,
  competitions: Trophy,
  matches: Swords,
  weeks: CalendarDays,
  stats: BarChart3,
  standings: ListOrdered,
  news: Newspaper,
  rules: BookText,
  season: RotateCcw,
  admins: KeyRound,
};

export function SidebarNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon ? ICONS[item.icon] : undefined;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                : "text-fg-muted hover:bg-sidebar-accent/60 hover:text-fg",
            )}
          >
            {Icon ? <Icon className="size-4" /> : null}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
