"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { SidebarNav, type NavGroup } from "@/components/sidebar-nav";

/**
 * Mobile-only slide-out drawer for the admin navigation.
 * Renders a hamburger button that opens an overlay drawer containing the
 * same SidebarNav used on desktop. Hidden at md+ where the static sidebar shows.
 */
export function AdminMobileNav({ groups }: { groups: NavGroup[] }) {
  const [open, setOpen] = useState(false);

  // Escape closes the drawer, and the page behind it should not scroll while
  // it is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="rounded-md p-2 text-fg-muted hover:bg-bg-elev md:hidden"
      >
        <Menu className="size-5" />
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          {/* Drawer */}
          <div className="absolute inset-y-0 left-0 flex w-64 max-w-[80vw] flex-col border-r border-sidebar-border bg-sidebar px-3 py-4">
            <div className="mb-6 flex items-center justify-between px-2">
              <span className="font-display text-lg font-bold text-fg">
                VFA Admin
              </span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
                className="rounded-md p-2 text-fg-muted hover:bg-bg-elev"
              >
                <X className="size-5" />
              </button>
            </div>
            <div onClick={() => setOpen(false)}>
              <SidebarNav groups={groups} />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
