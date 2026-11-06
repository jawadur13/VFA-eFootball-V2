"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Dialog, DialogOverlay, DialogPortal, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { SidebarNav, type NavGroup } from "@/components/sidebar-nav";

/**
 * Mobile and tablet slide-out drawer for the admin navigation.
 *
 * Built on the radix Dialog so the open drawer traps focus, returns it to the
 * hamburger on close, closes on Escape, locks the page scroll and is announced
 * as a modal. Hidden at lg+ where the static sidebar shows.
 */
export function AdminMobileNav({ groups }: { groups: NavGroup[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="Open menu"
          className="grid size-11 place-items-center rounded-md text-fg-muted hover:bg-bg-elev lg:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </DialogPrimitive.Trigger>
      <DialogPortal>
        <DialogOverlay className="lg:hidden" />
        <DialogPrimitive.Content
          className="fixed inset-y-0 left-0 z-50 flex h-dvh w-72 max-w-[85vw] translate-x-0 flex-col rounded-none border-r border-sidebar-border bg-sidebar px-3 py-4 pt-safe pb-safe outline-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:animate-in data-[state=open]:slide-in-from-left lg:hidden"
        >
          <div className="mb-6 flex shrink-0 items-center justify-between px-2">
            <DialogTitle className="text-subtitle font-display text-fg">
              VFA Admin
            </DialogTitle>
            <DialogPrimitive.Close
              aria-label="Close menu"
              className="grid size-11 place-items-center rounded-md text-fg-muted hover:bg-bg-elev"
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
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
