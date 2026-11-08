"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { AuctionNavLink } from "@/features/auction/promo-links"; // Season 09 auction — temporary

/**
 * The public navigation, grouped.
 *
 * It was eleven links in a row. Nothing was missing, but nothing was findable
 * either: Fixtures, Schedule and Results are three doors into the same room,
 * and Seasons, Honours and Rules are reference material sitting at the same
 * weight as the pages people open daily.
 *
 * Everything is still reachable — the flat list became four headings with the
 * rest underneath, so the top row is short enough to read and the grouping
 * says what each thing is for.
 */
type NavLink = { href: string; label: string; hint?: string };
type NavGroup = { label: string; href: string; links: NavLink[] };

/**
 * Links with no menu behind them.
 *
 * Matchday is first because it is the only page whose answer changes hour to
 * hour — everything else can wait behind a menu.
 */
const MATCHDAY: NavLink = { href: "/matchday", label: "Matchday" };
const NEWS: NavLink = { href: "/news", label: "News" };

const GROUPS: NavGroup[] = [
  {
    label: "Matches",
    // The heading is itself a link, so one click still reaches the obvious
    // page and the menu is an accelerator rather than a toll gate.
    href: "/fixtures",
    links: [
      { href: "/fixtures", label: "Fixtures", hint: "What is still to play" },
      { href: "/results", label: "Results", hint: "What has been played" },
      { href: "/schedule", label: "Schedule", hint: "The whole calendar, by Gameweek" },
    ],
  },
  {
    label: "Tables",
    href: "/standings",
    links: [
      { href: "/standings", label: "Standings", hint: "League and group tables" },
      { href: "/stats", label: "Statistics", hint: "Scorers, assists, involvement" },
      { href: "/competitions", label: "Competitions", hint: "The four VFA competitions" },
    ],
  },
  {
    // "Clubs" rather than "Teams", which is what the page itself is called.
    // Jawadur's call, having looked at both: the row across the top reads as
    // categories — Matchday, News, Matches, Tables, Clubs, More — and Teams
    // is the odd one that names a page instead of a kind of thing.
    label: "Clubs",
    href: "/teams",
    links: [
      { href: "/teams", label: "Teams", hint: "Every club in the association" },
      { href: "/players", label: "Players", hint: "Every player, by club and position" },
      { href: "/managers", label: "Managers", hint: "Who runs each club" },
    ],
  },
  {
    label: "More",
    href: "/rules",
    links: [
      { href: "/rules", label: "Rules", hint: "How competitions are run" },
      { href: "/honours", label: "Honours", hint: "Champions and award winners" },
      { href: "/records", label: "Records", hint: "Every season, counted at once" },
      { href: "/seasons", label: "Seasons", hint: "The archive" },
    ],
  },
];

/**
 * Every link, in order, for the phone menu.
 *
 * Flat rather than grouped. Headings are what make a *row* of five items
 * legible across the top of a wide screen; in a narrow list where everything
 * is visible at once they only add five rows of their own and push the last
 * links below the fold. The order still carries the grouping.
 */
const ALL_LINKS: NavLink[] = [MATCHDAY, NEWS, ...GROUPS.flatMap((group) => group.links)];

export function PublicNav() {
  const pathname = usePathname();
  /*
    Both menus remember the page they were opened on, so a navigation closes
    them without an effect: the answer to "is this menu still relevant" is
    computed while rendering rather than corrected afterwards.
  */
  const [opened, setOpened] = useState<{ menu: string | null; at: string }>({
    menu: null,
    at: pathname,
  });
  const [drawer, setDrawer] = useState<{ open: boolean; at: string }>({
    open: false,
    at: pathname,
  });
  const bar = useRef<HTMLDivElement>(null);

  const menu = opened.at === pathname ? opened.menu : null;
  const open = drawer.at === pathname && drawer.open;

  const setMenu = (next: string | null) => setOpened({ menu: next, at: pathname });
  const setOpen = (next: boolean) => setDrawer({ open: next, at: pathname });

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const groupActive = (group: NavGroup) => group.links.some((l) => isActive(l.href));

  /**
   * Close an open menu on a click elsewhere or on Escape.
   *
   * Both are what a menu is expected to do, and neither is something React can
   * observe from inside the component — the click that should close it happens
   * on some other element entirely.
   */
  useEffect(() => {
    if (!menu) return;

    const close = () => setOpened({ menu: null, at: pathname });
    const onPointerDown = (event: PointerEvent) => {
      if (!bar.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menu, pathname]);

  /**
   * While the drawer is open, the page behind it does not scroll.
   *
   * Without this, opening the menu and flicking down scrolls the article
   * underneath — so closing the menu leaves you somewhere you did not choose
   * to be. Escape closes it too, which the desktop menus already did and the
   * drawer, being the one more likely to be open by accident, did not.
   */
  useEffect(() => {
    if (!open) return;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawer({ open: false, at: pathname });
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, pathname]);

  return (
    /*
      `inset-top-safe`: installed, this bar reaches the top of the screen, so the
      padding goes inside it — the background has to run under the status bar or
      there is a seam where the site's colour stops. In a browser tab the inset
      is 0 and nothing moves.
    */
    <header className="sticky top-0 z-40 inset-top-safe border-b border-border bg-bg/90 backdrop-blur">
      <div
        ref={bar}
        className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3"
      >
        <Link href="/" className="flex items-center gap-2">
          <Image src="/logos/VFA_logo.webp" alt="VFA" width={32} height={32} preload />
          <span className="text-subtitle font-display text-fg">VFA</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          <Link
            href={MATCHDAY.href}
            aria-current={isActive(MATCHDAY.href) ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-2 text-body transition-colors",
              isActive(MATCHDAY.href)
                ? "bg-bg-hover font-medium text-fg"
                : "text-fg-muted hover:bg-bg-elev hover:text-fg",
            )}
          >
            {MATCHDAY.label}
          </Link>

          <Link
            href={NEWS.href}
            aria-current={isActive(NEWS.href) ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-2 text-body transition-colors",
              isActive(NEWS.href)
                ? "bg-bg-hover font-medium text-fg"
                : "text-fg-muted hover:bg-bg-elev hover:text-fg",
            )}
          >
            {NEWS.label}
          </Link>

          {GROUPS.map((group) => {
            const isOpen = menu === group.label;
            const single = group.links.length === 1;

            // One item behind a heading is not a menu, it is a link wearing a
            // chevron. Render it as what it is.
            if (single) {
              return (
                <Link
                  key={group.label}
                  href={group.links[0].href}
                  aria-current={groupActive(group) ? "page" : undefined}
                  className={cn(
                    "rounded-md px-3 py-2 text-body transition-colors",
                    groupActive(group)
                      ? "bg-bg-hover font-medium text-fg"
                      : "text-fg-muted hover:bg-bg-elev hover:text-fg",
                  )}
                >
                  {group.label}
                </Link>
              );
            }

            return (
              <div
                key={group.label}
                className="relative"
                onBlur={(event) => {
                  // Tabbing out of the menu closes it. A null target (a click on
                  // something that takes no focus) is left to the pointer handler.
                  const next = event.relatedTarget as Node | null;
                  if (isOpen && next && !event.currentTarget.contains(next)) setMenu(null);
                }}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                  event.preventDefault();
                  const wrapper = event.currentTarget;
                  const stops = () =>
                    Array.from(wrapper.querySelectorAll<HTMLElement>("button, a[href]"));
                  if (!isOpen) {
                    if (event.key === "ArrowDown") {
                      setMenu(group.label);
                      // The links exist once the menu has rendered.
                      setTimeout(() => stops()[1]?.focus(), 0);
                    }
                    return;
                  }
                  const items = stops();
                  const at = items.indexOf(document.activeElement as HTMLElement);
                  const step = event.key === "ArrowDown" ? 1 : -1;
                  items[(at + step + items.length) % items.length]?.focus();
                }}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-haspopup="true"
                  onClick={() => setMenu(isOpen ? null : group.label)}
                  className={cn(
                    "flex items-center gap-1 rounded-md px-3 py-2 text-body transition-colors",
                    groupActive(group) || isOpen
                      ? "bg-bg-hover font-medium text-fg"
                      : "text-fg-muted hover:bg-bg-elev hover:text-fg",
                  )}
                >
                  {group.label}
                  <ChevronDown
                    className={cn("size-4 transition-transform", isOpen && "rotate-180")}
                    aria-hidden="true"
                  />
                </button>

                {isOpen ? (
                  <div className="absolute top-full left-0 z-50 mt-1 w-64 overflow-hidden rounded-xl bg-bg-raised p-1 shadow-e3">
                    {group.links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        aria-current={isActive(link.href) ? "page" : undefined}
                        className={cn(
                          "flex flex-col gap-0.5 rounded-lg px-3 py-2 transition-colors",
                          isActive(link.href)
                            ? "bg-bg-hover text-fg"
                            : "text-fg-body hover:bg-bg-hover",
                        )}
                      >
                        <span className="text-body font-medium">{link.label}</span>
                        {link.hint ? (
                          <span className="text-small text-fg-subtle">{link.hint}</span>
                        ) : null}
                      </Link>
                    ))}
                    {group.label === "More" ? <AuctionNavLink variant="menu" /> : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <form action="/search" role="search" className="relative hidden sm:block">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-fg-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              placeholder="Search"
              aria-label="Search the site"
              className="h-9 pointer-coarse:h-11 w-40 rounded-md border border-input bg-transparent pl-8 text-base text-fg placeholder:text-fg-subtle focus-visible:w-56 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring md:text-body lg:w-44"
            />
          </form>

          <Link
            href="/login"
            className="hidden rounded-md border border-input px-3 py-1.5 text-body text-fg-body hover:bg-bg-elev sm:inline-block"
          >
            Login
          </Link>
          <button
            type="button"
            aria-label="Toggle menu"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen(!open)}
            className="grid size-11 place-items-center rounded-md text-fg-muted hover:bg-bg-elev lg:hidden"
          >
            {open ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/*
        On a phone every link is listed rather than hidden behind a second
        tap: a menu inside a menu is where things go missing.

        Two columns and no headings. One column with headings ran to about
        700px — taller than the drawer, so the last links sat below the fold.
        This is six rows.
      */}
      {open ? (
        <nav
          id="mobile-menu"
          aria-label="Main"
          /*
            All the room under the header, not 70% of the screen. The page
            behind it is frozen while it is open, so leaving a third of the
            viewport showing a page nobody can scroll buys nothing — and it
            was the difference between the last group being on screen and
            being below the fold.
          */
          className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain border-t border-border bg-bg px-4 py-3 lg:hidden"
        >
          <form action="/search" role="search" className="relative mb-4">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              placeholder="Search clubs, players, news"
              aria-label="Search the site"
              className="h-10 pointer-coarse:h-11 w-full rounded-md border border-input bg-transparent pl-9 text-base text-fg placeholder:text-fg-subtle focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring md:text-body"
            />
          </form>

          <AuctionNavLink variant="drawer" />
          <div className="grid grid-cols-2 gap-1">
            {ALL_LINKS.map((link, index) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                className={cn(
                  // An odd count leaves one over, and half a row with a gap
                  // beside it reads as something missing rather than as a
                  // layout. The last one takes the whole row instead.
                  ALL_LINKS.length % 2 === 1 &&
                    index === ALL_LINKS.length - 1 &&
                    "col-span-2",
                  "truncate rounded-md px-3 py-2.5 text-body",
                  isActive(link.href)
                    ? "bg-bg-hover font-medium text-fg"
                    : "text-fg-muted hover:bg-bg-elev hover:text-fg",
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>
          <Link
            href="/login"
            className="mt-3 block rounded-md border border-input px-3 py-2.5 text-center text-body text-fg-body"
          >
            Login
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
