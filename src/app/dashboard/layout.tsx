import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { requireManager } from "@/server/auth";
import { LogoutButton } from "@/components/logout-button";
import { DashboardNav } from "./dashboard-nav";

export const metadata: Metadata = {
  title: { template: "%s — VFA Manager", default: "VFA Manager" },
  robots: { index: false, follow: false },
};

/**
 * Who is signed in is request data, so it suspends on its own rather than
 * holding the whole dashboard back.
 */
async function ManagerName() {
  const actor = await requireManager();
  return (
    <span className="hidden text-body text-fg-muted sm:inline">{actor.displayName}</span>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-bg-elev focus:px-3 focus:py-2 focus:text-body focus:text-fg"
      >
        Skip to content
      </a>
      <header className="inset-top-safe flex h-auto min-h-14 items-center justify-between border-b border-border bg-brand px-4 sm:px-6">
        <Link href="/dashboard" className="flex items-center gap-2">
          <Image src="/logos/VFA_logo.webp" alt="VFA" width={28} height={28} />
          <span className="text-subtitle font-display text-fg">VFA Manager</span>
        </Link>
        <div className="flex items-center gap-3">
          <Suspense fallback={null}>
            <ManagerName />
          </Suspense>
          <LogoutButton />
        </div>
      </header>
      <div className="mx-auto w-full max-w-4xl flex-1 p-4 sm:p-6">
        <DashboardNav />
        <main id="main" className="mt-6">{children}</main>
      </div>
    </div>
  );
}
