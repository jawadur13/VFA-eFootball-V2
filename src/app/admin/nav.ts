import type { AdminCapability } from "@/server/auth";
import type { NavItem } from "@/components/sidebar-nav";

/**
 * The sidebar shows only what this admin can actually open (spec 11 §2.3), so
 * nobody clicks into a screen that will refuse them. `needs: null` means any
 * admin may see it.
 *
 * Grouped rather than a flat list of thirteen: what you touch on a match day,
 * who is in the league, and the things you set up once. Empty groups disappear,
 * so an admin with one capability sees one heading, not three.
 */
export type NavEntry = NavItem & { needs: AdminCapability[] | null };

export const NAV: { title: string; items: NavEntry[] }[] = [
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
      // Friendlies: their own tables, never part of a competition (0057).
      {
        href: "/admin/friendlies",
        label: "Friendlies",
        icon: "matches",
        needs: ["fixtures.manage", "results.enter"],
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
