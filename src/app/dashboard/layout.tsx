import Image from "next/image";
import Link from "next/link";
import { requireManager } from "@/server/auth";
import { LogoutButton } from "@/components/logout-button";
import { DashboardNav } from "./dashboard-nav";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await requireManager();

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-14 items-center justify-between border-b border-border bg-brand px-4 sm:px-6">
        <Link href="/dashboard" className="flex items-center gap-2">
          <Image src="/logos/VFA_logo.webp" alt="VFA" width={28} height={28} />
          <span className="font-display font-bold text-fg">VFA Manager</span>
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-fg-muted sm:inline">
            {actor.displayName}
          </span>
          <LogoutButton />
        </div>
      </header>
      <div className="mx-auto w-full max-w-4xl flex-1 p-4 sm:p-6">
        <DashboardNav />
        <main className="mt-6">{children}</main>
      </div>
    </div>
  );
}
