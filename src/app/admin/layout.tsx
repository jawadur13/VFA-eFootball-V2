import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin, can } from "@/server/auth";
import { SidebarNav, type NavGroup } from "@/components/sidebar-nav";
import { AdminMobileNav, AdminSectionName } from "@/components/admin-mobile-nav";
import { LogoutButton } from "@/components/logout-button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminChrome } from "./admin-chrome";
import { NAV } from "./nav";

export const metadata: Metadata = {
  title: { template: "%s — VFA Admin", default: "VFA Admin" },
  robots: { index: false, follow: false },
};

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
