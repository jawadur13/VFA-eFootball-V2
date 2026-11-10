import type { Metadata } from "next";
import { Suspense } from "react";
import { requireManager } from "@/server/auth";
import { LogoutButton } from "@/components/logout-button";
import { DashboardChrome } from "./dashboard-chrome";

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
    <DashboardChrome
      account={
        <>
          <Suspense fallback={null}>
            <ManagerName />
          </Suspense>
          <LogoutButton />
        </>
      }
    >
      {children}
    </DashboardChrome>
  );
}
