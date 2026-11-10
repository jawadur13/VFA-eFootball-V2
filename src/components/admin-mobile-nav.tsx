"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Dialog, DialogOverlay, DialogPortal, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { SidebarNav, type NavGroup } from "@/components/sidebar-nav";
import { adminSectionTitle } from "@/components/admin-section";

/**
 * The current section's name, for the header below lg (A21): under a small
 * "VFA Admin" in the website, alone as the app bar's title in the app.
 */
export function AdminSectionName({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  return (
    <div className="flex min-w-0 flex-col justify-center leading-tight">
      <span className="text-small text-fg-subtle app:hidden">VFA Admin</span>
      <span className="truncate text-subtitle font-display text-fg">
        {adminSectionTitle(pathname, groups)}
      </span>
    </div>
  );
}

/**
 * Mobile and tablet slide-out drawer for the admin navigation.
 *
 * Built on the radix Dialog so the open drawer traps focus, returns it to the
 * hamburger on close, closes on Escape, locks the page scroll and is announced
 * as a modal. Hidden at lg+ where the static sidebar shows.
 *
 * `footer` sits under the nav, pinned to the bottom: who is signed in and
 * Sign out, which on a phone live here rather than in the header.
 */
export function AdminMobileNav({
  groups,
  footer,
}: {
  groups: NavGroup[];
  footer?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="Open menu"
          className="grid size-11 shrink-0 place-items-center rounded-md text-fg-muted hover:bg-bg-elev focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </DialogPrimitive.Trigger>
      <DialogPortal>
        <DialogOverlay className="lg:hidden" />
        <DialogPrimitive.Content
          className="fixed inset-y-0 left-0 z-50 flex h-dvh w-72 max-w-[85vw] translate-x-0 flex-col rounded-none border-r border-sidebar-border bg-sidebar py-4 pt-safe pr-3 pb-safe pl-[max(0.75rem,env(safe-area-inset-left))] outline-none [--pb-safe-min:1rem] [--pt-safe-min:1rem] data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:animate-in data-[state=open]:slide-in-from-left lg:hidden"
        >
          <div className="mb-6 flex shrink-0 items-center justify-between px-2">
            <DialogTitle className="text-subtitle font-display text-fg">
              VFA Admin
            </DialogTitle>
            <DialogPrimitive.Close
              aria-label="Close menu"
              className="grid size-11 place-items-center rounded-md text-fg-muted hover:bg-bg-elev focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-5" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          <DialogDescription className="sr-only">
            Admin navigation
          </DialogDescription>
          {/*
            The nav scrolls inside the drawer: fifteen links do not fit on a
            phone. `min-h-0` because a flex child will not shrink below its own
            content without it, so the overflow would never engage. A click on
            a link closes the drawer.
          */}
          <div
            className="min-h-0 flex-1 overflow-y-auto"
            onClick={() => setOpen(false)}
          >
            <SidebarNav groups={groups} />
          </div>
          {footer ? (
            <div className="mt-4 flex shrink-0 flex-col gap-2 border-t border-sidebar-border pt-3">
              {footer}
            </div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
