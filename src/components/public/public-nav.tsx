"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/news", label: "News" },
  { href: "/competitions", label: "Competitions" },
  { href: "/fixtures", label: "Fixtures" },
  { href: "/schedule", label: "Schedule" },
  { href: "/results", label: "Results" },
  { href: "/standings", label: "Standings" },
  { href: "/teams", label: "Teams" },
  { href: "/stats", label: "Stats" },
  { href: "/seasons", label: "Seasons" },
  { href: "/honours", label: "Honours" },
  { href: "/rules", label: "Rules" },
];

export function PublicNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <Image
            src="/logos/VFA_logo.webp"
            alt="VFA"
            width={32}
            height={32}
            priority
          />
          <span className="font-display text-lg font-bold text-fg">VFA</span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "rounded-md px-3 py-1.5 text-body transition-colors",
                isActive(l.href)
                  ? "bg-bg-hover font-medium text-fg"
                  : "text-fg-muted hover:bg-bg-elev hover:text-fg",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden rounded-md border border-border px-3 py-1.5 text-body text-fg-body hover:bg-bg-elev sm:inline-block"
          >
            Login
          </Link>
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setOpen((v) => !v)}
            className="rounded-md p-2 text-fg-muted hover:bg-bg-elev lg:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <nav className="border-t border-border bg-bg px-4 py-2 lg:hidden">
          {[...LINKS, { href: "/login", label: "Login" }].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={cn(
                "block rounded-md px-3 py-2 text-body",
                isActive(l.href)
                  ? "bg-bg-hover font-medium text-fg"
                  : "text-fg-muted hover:bg-bg-elev hover:text-fg",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
