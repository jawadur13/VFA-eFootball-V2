"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { rememberSubmittedSearch } from "@/lib/use-recent-searches";
import { cn } from "@/lib/utils";
import { COMPETITION_META } from "@/lib/competitions";
import { PAGE_FRAME } from "@/components/ui/page-container";
import { ClubBadge } from "@/components/public/team-crest";
import { LanguageToggle } from "@/components/public/language-toggle";
import { ThemeToggle } from "@/components/public/theme-toggle";
import { Tr, useTr } from "@/components/public/tr";
import { SEARCH_INPUT_ATTR } from "@/components/public/search-shortcut";
import { AUCTION_PROMO } from "@/features/auction/promo";
import { AuctionLink } from "./auction-link";
import { AuctionFeed, useIsHydratedWeb, useWebAuction } from "./auction-state";
import { LiveStrip } from "./live-strip";
import { MobileDrawer } from "./mobile-drawer";
import { panelLink } from "./styles";
import {
  CLUBS_LINKS,
  MATCHDAY,
  MATCHES_LINKS,
  MORE_LINKS,
  NEWS,
  SITE_GROUPS,
  TABLES_LINKS,
  auctionEntry,
  condensedMoreActive,
  isActiveHref,
  showAuctionEntry,
  type NavLink,
} from "./nav-model";
import type { SiteClub, SiteCompetition } from "./site-data";

type MenuId = "matches" | "tables" | "clubs" | "more" | "more-condensed";
type Opened = { menu: MenuId | null; via: "hover" | "click"; at: string };

/** Hover opens a menu only on a device that can hover (never on touch). */
const canHover = () =>
  typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;

const topItem = (active: boolean) =>
  cn(
    "flex min-h-10 items-center gap-1 rounded-md px-3 text-body transition-colors pointer-coarse:min-h-11",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    active ? "bg-bg-hover font-medium text-fg" : "text-fg-muted hover:bg-bg-elev hover:text-fg",
  );

/**
 * The website header (spec §4.2). `web:` only — the app has its own bars.
 *
 * - lg and up: Matchday, News, then mega menus for Matches, Tables and Clubs
 *   (crests and competition logos), and a small More.
 * - md to lg: condensed to Matchday, Matches, Tables and a More that holds the
 *   whole site in its three groups.
 * - below md: the menu button and a grouped drawer.
 *
 * The menus are disclosures, not ARIA menus: a button with `aria-expanded`
 * that shows a panel of ordinary links. Click and keyboard always work; hover
 * opens them only under `(hover: hover)`. Escape closes and returns focus to
 * the button; a click elsewhere or tabbing out closes.
 */
export function WebHeader({
  clubs,
  competitions,
  archive,
}: {
  clubs: SiteClub[];
  competitions: SiteCompetition[];
  archive: { href: string; label: string } | null;
}) {
  const pathname = usePathname();
  const t = useTr();
  // The auction subscription runs only in the website shell, after hydration.
  const feed = useIsHydratedWeb();
  const auctionState = useWebAuction();

  /*
    Both the menus and the drawer remember the page they were opened on, so a
    navigation closes them without an effect.
  */
  const [opened, setOpened] = useState<Opened>({ menu: null, via: "click", at: pathname });
  const [drawer, setDrawer] = useState<{ open: boolean; at: string }>({
    open: false,
    at: pathname,
  });
  const bar = useRef<HTMLElement>(null);

  const menu = opened.at === pathname ? opened.menu : null;
  const via = opened.via;
  const open = drawer.at === pathname && drawer.open;

  const setMenu = (next: MenuId | null, how: Opened["via"] = "click") =>
    setOpened({ menu: next, via: how, at: pathname });
  const setOpen = (next: boolean) => setDrawer({ open: next, at: pathname });
  const isActive = (href: string) => isActiveHref(pathname, href);
  const anyActive = (links: NavLink[]) => links.some((l) => isActive(l.href));

  /* A click outside the header or Escape closes an open menu. */
  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!bar.current?.contains(event.target as Node)) {
        setOpened({ menu: null, via: "click", at: pathname });
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Focus goes back to the button only if it was in the header; Escape
      // pressed elsewhere (a menu that hover opened) leaves focus alone.
      const trigger = bar.current?.querySelector<HTMLElement>(`[aria-controls="${menu}-panel"]`);
      const inside = !!bar.current?.contains(document.activeElement);
      setOpened({ menu: null, via: "click", at: pathname });
      if (inside) trigger?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menu, pathname]);

  /* The open drawer freezes the page behind it; Escape closes it. */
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

  /** What a disclosure needs: whether it is open, how, and a way to change that. */
  const disclosure = (id: MenuId) => ({
    id,
    isOpen: menu === id,
    via,
    onChange: (next: Opened["via"] | null) => {
      if (next === null) {
        // Only close the menu if it is still this one (hover moves between them).
        setOpened((current) => (current.menu === id ? { ...current, menu: null } : current));
      } else {
        setMenu(id, next);
      }
    },
  });

  const auction = auctionEntry(auctionState, AUCTION_PROMO);
  const showAuction = showAuctionEntry(auctionState, AUCTION_PROMO);

  return (
    <>
      {feed ? <AuctionFeed /> : null}
      {/*
        `inset-top-safe`: the background runs under a status bar if there is
        one. `relative` context for the mega panels is the sticky header itself,
        so they span the full width under it.
      */}
      <header
        ref={bar}
        className="sticky top-0 z-40 inset-top-safe border-b border-border bg-bg/90 backdrop-blur app:hidden"
      >
        <div className={cn(PAGE_FRAME, "flex h-16 items-center justify-between gap-3")}>
          <Link
            href="/"
            className="flex min-h-11 shrink-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Image src="/logos/VFA_logo.webp" alt="VFA" width={32} height={32} preload />
            <span className="text-subtitle font-display text-fg">VFA</span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
            <Link
              href={MATCHDAY.href}
              aria-current={isActive(MATCHDAY.href) ? "page" : undefined}
              className={topItem(isActive(MATCHDAY.href))}
            >
              <Tr en={MATCHDAY.label} />
            </Link>
            <Link
              href={NEWS.href}
              aria-current={isActive(NEWS.href) ? "page" : undefined}
              className={cn(topItem(isActive(NEWS.href)), "hidden lg:flex")}
            >
              <Tr en={NEWS.label} />
            </Link>

            {/* md–lg: the headings are plain links; lg+: mega menus. */}
            <Link
              href="/fixtures"
              aria-current={anyActive(MATCHES_LINKS) ? "page" : undefined}
              className={cn(topItem(anyActive(MATCHES_LINKS)), "lg:hidden")}
            >
              <Tr en="Matches" />
            </Link>
            <Link
              href="/standings"
              aria-current={anyActive(TABLES_LINKS) ? "page" : undefined}
              className={cn(topItem(anyActive(TABLES_LINKS)), "lg:hidden")}
            >
              <Tr en="Tables" />
            </Link>

            <Disclosure
              {...disclosure("matches")}
              label="Matches"
              active={anyActive(MATCHES_LINKS)}
              className="hidden lg:block"
            >
              <MegaPanel id="matches-panel" label="Matches">
                <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                  <LinkList links={MATCHES_LINKS} isActive={isActive} columns />
                  <CompetitionTiles competitions={competitions} heading="Competitions" />
                </div>
              </MegaPanel>
            </Disclosure>

            <Disclosure
              {...disclosure("tables")}
              label="Tables"
              active={anyActive(TABLES_LINKS)}
              className="hidden lg:block"
            >
              <MegaPanel id="tables-panel" label="Tables">
                <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                  <LinkList links={TABLES_LINKS} isActive={isActive} columns />
                  <CompetitionTiles competitions={competitions} heading="Competition tables" />
                </div>
              </MegaPanel>
            </Disclosure>

            <Disclosure
              {...disclosure("clubs")}
              label="Clubs"
              active={anyActive(CLUBS_LINKS)}
              className="hidden lg:block"
            >
              <MegaPanel id="clubs-panel" label="Clubs">
                <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
                  <div className="flex flex-col gap-3">
                    <PanelHeading>
                      <Tr en="Clubs" />
                    </PanelHeading>
                    <ul className="grid grid-cols-3 gap-1 xl:grid-cols-4">
                      {clubs.map((club) => {
                        const href = `/teams/${club.slug}`;
                        return (
                          <li key={club.slug}>
                            <Link
                              href={href}
                              aria-current={isActive(href) ? "page" : undefined}
                              className={cn(
                                panelLink(isActive(href)),
                                "flex items-center gap-2.5 px-2 py-1.5 pointer-coarse:min-h-11",
                              )}
                            >
                              <ClubBadge name={club.name} logoUrl={club.logoUrl} size={28} />
                              <span className="truncate text-body">{club.name}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <LinkList links={CLUBS_LINKS} isActive={isActive} heading="Browse" />
                </div>
              </MegaPanel>
            </Disclosure>

            {/* md–lg: everything else, in the footer's three groups. */}
            <Disclosure
              {...disclosure("more-condensed")}
              label="More"
              active={condensedMoreActive(pathname)}
              className="lg:hidden"
            >
              <MegaPanel id="more-condensed-panel" label="More">
                <div className="grid grid-cols-3 gap-6">
                  {SITE_GROUPS.map((group) => (
                    <LinkList
                      key={group.heading}
                      heading={group.heading}
                      links={group.links}
                      isActive={isActive}
                      compact
                    />
                  ))}
                </div>
                {showAuction ? (
                  <div className="mt-4 border-t border-border pt-4">
                    <AuctionLink entry={auction} isActive={isActive} />
                  </div>
                ) : null}
              </MegaPanel>
            </Disclosure>

            {/* lg+: a small dropdown — the rest already has a menu of its own. */}
            <Disclosure
              {...disclosure("more")}
              label="More"
              active={
                anyActive(MORE_LINKS) || isActive("/auction") || isActive("/auction-rule")
              }
              className="relative hidden lg:block"
            >
              <div
                id="more-panel"
                className="absolute top-full right-0 z-50 mt-2 w-80 rounded-xl bg-bg-raised p-1.5 shadow-e3"
              >
                <LinkList links={MORE_LINKS} isActive={isActive} />
                {showAuction ? (
                  <AuctionLink entry={auction} isActive={isActive} />
                ) : null}
              </div>
            </Disclosure>
          </nav>

          <div className="flex items-center gap-2">
            <form action="/search" role="search" onSubmit={rememberSubmittedSearch} className="relative hidden lg:block">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-fg-subtle"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                placeholder={t("Search")}
                aria-label={t("Search the site")}
                // `/` and Ctrl+K focus this box (components/public/search-shortcut.tsx).
                {...{ [SEARCH_INPUT_ATTR]: "header" }}
                aria-keyshortcuts="/ Control+K Meta+K"
                className="peer h-9 w-40 rounded-md border border-input bg-transparent pr-8 pl-8 text-body text-fg placeholder:text-fg-subtle focus-visible:border-ring pointer-coarse:h-11 xl:w-52"
              />
              {/* The shortcut, shown only where it works: this box is lg and up,
                  and a touch screen has no keyboard to press it on. Hidden
                  while the box is in use. */}
              <kbd
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-2 grid h-5 min-w-5 -translate-y-1/2 place-items-center rounded border border-border px-1 font-sans text-small leading-none text-fg-muted peer-focus:hidden peer-[:not(:placeholder-shown)]:hidden pointer-coarse:hidden"
              >
                /
              </kbd>
            </form>
            <Link
              href="/search"
              aria-label="Search"
              className="hidden size-11 place-items-center rounded-md text-fg-muted hover:bg-bg-elev hover:text-fg focus-visible:outline-2 focus-visible:outline-ring sm:grid lg:hidden"
            >
              <Search className="size-5" aria-hidden="true" />
            </Link>

            <Link
              href="/login"
              className="hidden min-h-9 items-center rounded-md border border-input px-3 text-body text-fg-body hover:bg-bg-elev focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11 sm:inline-flex"
            >
              <Tr en="Login" />
            </Link>
            <ThemeToggle iconOnly className="hidden md:inline-flex" />
            <LanguageToggle className="hidden md:inline-flex" />
            <button
              type="button"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen(!open)}
              className="grid size-11 place-items-center rounded-md text-fg-muted hover:bg-bg-elev focus-visible:outline-2 focus-visible:outline-ring md:hidden"
            >
              {open ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {open ? (
          <MobileDrawer
            isActive={isActive}
            archive={archive}
            auction={showAuction ? auction : null}
          />
        ) : null}
      </header>
      <LiveStrip state={auctionState} />
    </>
  );
}

function Disclosure({
  id,
  label,
  active,
  isOpen,
  via,
  onChange,
  className,
  children,
}: {
  id: MenuId;
  label: string;
  active: boolean;
  isOpen: boolean;
  via: Opened["via"];
  onChange: (next: Opened["via"] | null) => void;
  className?: string;
  children: React.ReactNode;
}) {
  /*
    Hover intent: a mouse resting ~100ms opens the menu, so sweeping across the
    bar on the way somewhere else opens nothing. Leaving gives a short grace
    period, so crossing the gap between button and panel does not close a menu
    that hover opened.
  */
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (openTimer.current) clearTimeout(openTimer.current);
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );
  const clearTimers = () => {
    if (openTimer.current) clearTimeout(openTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
  };

  return (
    <div
      className={className}
      onPointerEnter={(event) => {
        clearTimers();
        if (event.pointerType !== "mouse" || !canHover() || isOpen) return;
        openTimer.current = setTimeout(() => onChange("hover"), 100);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "mouse") return;
        clearTimers();
        if (!isOpen || via !== "hover") return;
        closeTimer.current = setTimeout(() => onChange(null), 160);
      }}
      onBlur={(event) => {
        // Tabbing out closes it. A null target (a click on something that
        // takes no focus) is left to the outside-click handler.
        const next = event.relatedTarget as Node | null;
        if (isOpen && next && !event.currentTarget.contains(next)) onChange(null);
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowDown") return;
        const wrapper = event.currentTarget;
        if (event.target !== wrapper.querySelector("button")) return;
        event.preventDefault();
        if (!isOpen) onChange("click");
        // The links exist once the panel has rendered.
        setTimeout(() => wrapper.querySelector<HTMLElement>(`#${id}-panel a[href]`)?.focus(), 0);
      }}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        // Only while the panel exists: it is not rendered when closed.
        aria-controls={isOpen ? `${id}-panel` : undefined}
        onClick={() => {
          clearTimers();
          // A menu that hover opened stays open on the click that follows it.
          if (isOpen && via === "hover") onChange("click");
          else onChange(isOpen ? null : "click");
        }}
        className={topItem(active || isOpen)}
      >
        <Tr en={label} />
        <ChevronDown
          className={cn(
            "size-4 transition-transform motion-reduce:transition-none",
            isOpen && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>
      {isOpen ? children : null}
    </div>
  );
}

/** A full-width panel under the header, lined up with the page frame. */
function MegaPanel({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  const t = useTr();
  return (
    <div
      id={id}
      role="region"
      aria-label={t(label)}
      className="absolute inset-x-0 top-full z-50 border-b border-border bg-bg-raised shadow-e3"
    >
      <div className={cn(PAGE_FRAME, "max-h-[calc(100dvh-5rem)] overflow-y-auto py-6")}>
        {children}
      </div>
    </div>
  );
}

function PanelHeading({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-small font-medium tracking-wide text-fg-subtle uppercase">
      {children}
    </span>
  );
}

function LinkList({
  links,
  isActive,
  heading,
  columns,
  compact,
}: {
  links: NavLink[];
  isActive: (href: string) => boolean;
  heading?: string;
  /** Two columns of links at lg (a mega panel's left half). */
  columns?: boolean;
  /** Labels only, no hints. */
  compact?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      {heading ? (
        <PanelHeading>
          <Tr en={heading} />
        </PanelHeading>
      ) : null}
      <ul className={cn("grid gap-0.5", columns && "sm:grid-cols-2")}>
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={cn(
                panelLink(isActive(link.href)),
                "flex min-h-11 flex-col justify-center gap-0.5 px-3 py-2",
              )}
            >
              <span className="text-body font-medium">
                <Tr en={link.label} />
              </span>
              {link.hint && !compact ? (
                <span className="text-small text-fg-subtle">{link.hint}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CompetitionTiles({
  competitions,
  heading,
}: {
  competitions: SiteCompetition[];
  heading: string;
}) {
  if (competitions.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <PanelHeading>
        <Tr en={heading} />
      </PanelHeading>
      <ul className="grid grid-cols-2 gap-2">
        {competitions.map((competition) => {
          const meta = COMPETITION_META[competition.code];
          return (
            <li key={competition.slug}>
              <Link
                href={`/competitions/${competition.slug}`}
                style={{ ["--comp" as string]: meta.accentVar }}
                className="comp-edge flex items-center gap-3 rounded-lg bg-bg-elev px-3 py-2.5 transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Image src={meta.logo} alt="" width={40} height={40} className="size-10 shrink-0" />
                <span className="flex min-w-0 flex-col">
                  <span
                    style={{ color: meta.accentVar }}
                    className="text-small font-display font-bold"
                  >
                    {competition.code}
                  </span>
                  <span className="truncate text-small text-fg-muted">{competition.name}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
