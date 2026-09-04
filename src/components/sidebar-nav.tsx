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
  ScrollText,
  Star,
  MessageCircle,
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
  | "admins"
  | "audit"
  | "awards"
  | "chat";

export type NavItem = {
  href: string;
  label: string;
  icon?: NavIcon;
};

/**
 * A titled run of links.
 *
 * Thirteen items at one level gave no sense of which were daily work and which
 * were season setup, so the sidebar now groups them and says so.
 */
export type NavGroup = {
  title: string;
  items: NavItem[];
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
  audit: ScrollText,
  awards: Star,
  chat: MessageCircle,
};

export function SidebarNav({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-6">
      {groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-1">
          <span className="px-3 pb-1 text-small font-medium tracking-wide text-fg-subtle uppercase">
            {group.title}
          </span>
          {group.items.map((item) => {
            // "/admin" would otherwise light up for every page beneath it.
            const active =
              pathname === item.href ||
              (item.href !== "/admin" && pathname.startsWith(item.href + "/"));
            const Icon = item.icon ? ICONS[item.icon] : undefined;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-3 rounded-lg px-3 py-2 text-body transition-colors",
                  active
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-fg-muted hover:bg-sidebar-accent/60 hover:text-fg",
                )}
              >
                {active ? (
                  <span
                    aria-hidden
                    className="absolute top-1/2 left-0 h-5 w-0.5 -translate-y-1/2 rounded-r bg-accent-blue"
                  />
                ) : null}
                {Icon ? <Icon className="size-4 shrink-0" /> : null}
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
