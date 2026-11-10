/**
 * The manager dashboard's pages (D7), and what each is called — in the
 * website's nav, and as a screen title in the installed app's bar.
 *
 * Pure, so the nav and the app bar title read the same list.
 */

export type DashboardSection = {
  href: string;
  /** The nav label in the website. */
  label: string;
  /** The app bar title, and the segment label in the app (shorter). */
  title: string;
};

export const DASHBOARD_SECTIONS: DashboardSection[] = [
  { href: "/dashboard", label: "Overview", title: "Overview" },
  { href: "/dashboard/team", label: "Club branding", title: "Branding" },
  { href: "/dashboard/squad", label: "Squad", title: "Squad" },
  { href: "/dashboard/profile", label: "My profile", title: "Profile" },
];

export const DASHBOARD_AUCTION: DashboardSection = {
  href: "/dashboard/auction",
  label: "Auction",
  title: "Auction",
};

const ALL = [...DASHBOARD_SECTIONS, DASHBOARD_AUCTION];

/** "My club" for anything under /dashboard the list doesn't name. */
export const DASHBOARD_FALLBACK_TITLE = "My club";

/**
 * The section a dashboard path belongs to: the longest href that is the path
 * or a parent of it (so /dashboard itself only matches exactly).
 */
export function dashboardSection(pathname: string): DashboardSection | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  let best: DashboardSection | null = null;
  for (const section of ALL) {
    const match =
      path === section.href ||
      (section.href !== "/dashboard" && path.startsWith(`${section.href}/`));
    if (match && (!best || section.href.length > best.href.length)) best = section;
  }
  return best;
}

/** The app bar title for a dashboard path. */
export function dashboardTitle(pathname: string): string {
  return dashboardSection(pathname)?.title ?? DASHBOARD_FALLBACK_TITLE;
}
