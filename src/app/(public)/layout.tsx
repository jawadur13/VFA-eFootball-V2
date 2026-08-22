import Link from "next/link";
import { PublicNav } from "@/components/public/public-nav";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col">
      <PublicNav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        {children}
      </main>
      <footer className="border-t border-border bg-bg-elev">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-fg-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} Virtual Football Association. All
            rights reserved.
          </p>
          <div className="flex gap-4">
            <Link href="/rules" className="hover:text-fg">
              Rules
            </Link>
            <Link href="/competitions" className="hover:text-fg">
              Competitions
            </Link>
            <Link href="/login" className="hover:text-fg">
              Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
