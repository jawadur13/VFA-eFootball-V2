import Link from "next/link";
import Image from "next/image";
import { cacheLife } from "next/cache";
import { ChevronDown } from "lucide-react";
import { COMPETITION_META } from "@/lib/competitions";
import { copyrightYear } from "@/lib/copyright-year";
import { PAGE_FRAME } from "@/components/ui/page-container";
import { SITE_GROUPS } from "@/components/web-shell/nav-model";
import { getSiteCompetitions } from "@/components/web-shell/site-data";
import { LanguageToggle } from "@/components/public/language-toggle";
import { Tr, TrNav } from "@/components/public/tr";
import { PartnerLink, PartnerLockup } from "@/components/sponsor/partner";
import { StoreLink, StoreLockup } from "@/components/sponsor/store";
import { SPONSOR, sponsorShown, storeShown } from "@/lib/sponsor";

/**
 * The copyright year.
 *
 * Under Cache Components, reading the clock in a server component is an error
 * unless the scope is cached — otherwise a prerendered page would freeze
 * whatever year it was built in. Cached for a day, like every public read, but
 * never past midnight on 31 December (copyrightYear).
 */
async function Year() {
  "use cache";
  const { year, revalidate } = copyrightYear();
  cacheLife({ stale: 300, revalidate, expire: 60 * 60 * 24 * 7 });
  return <>{year}</>;
}

/** Footer links: 24px tall everywhere, 44px on touch (WCAG 2.5.8). */
const LINK =
  "flex min-h-6 items-center text-body text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11";

const BOTTOM_LINKS = [
  { href: "/rules", label: "Rules" },
  { href: "/records", label: "Records" },
  { href: "/seasons", label: "Archive" },
  { href: "/photo-credits", label: "Photo credits" },
  { href: "/login", label: "Manager login" },
];

/**
 * The foot of every website page (spec §4.2). The app has none: its More
 * screen carries the same links.
 *
 * It carries the whole site, in the same three groups as the phone menu, and
 * the four competitions get their own row of logos: they are the product.
 *
 * On a phone each group is a closed `<details>`, so the footer is a short
 * index rather than a page of links (cross-cutting finding 2). From tablet up
 * the same groups are plain columns. Both are rendered and one is hidden: a
 * closed `<details>` cannot be opened by CSS alone in every browser.
 */
export async function SiteFooter() {
  /*
    A slug belongs to a season, so the competition links come from the
    database — the live season's, or off-season the latest played one's (the
    route redirects to the archive then). Cached reads; no query per render.
  */
  const competitions = await getSiteCompetitions();

  return (
    <footer className="mt-8 border-t border-border bg-bg-elev pb-24 sm:pb-0 app:hidden">
      <div className={`${PAGE_FRAME} flex flex-col gap-5 py-5 wide:gap-8 wide:py-10`}>
        {/* The partners, above the link groups (src/lib/sponsor.ts): Cashly
            first and larger, the store after it and smaller. */}
        {sponsorShown("footer") || storeShown("footer") ? (
          <div className="flex flex-wrap items-center gap-x-10 gap-y-4 border-b border-border pb-5 wide:pb-8">
            {sponsorShown("footer") ? (
              <PartnerLink className="flex w-fit flex-wrap items-center gap-x-5 gap-y-1 rounded-lg">
                <PartnerLockup animate size="feature" />{" "}
                <span className="text-body text-fg-muted">
                  <Tr en={SPONSOR.line} />
                </span>
              </PartnerLink>
            ) : null}
            {storeShown("footer") ? (
              <StoreLink className="flex w-fit items-center rounded-lg sm:ml-auto">
                <StoreLockup />
              </StoreLink>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 wide:grid-cols-2 wide:gap-8 wide:lg:grid-cols-4">
          <div className="flex flex-col gap-1 wide:gap-3">
            <Link
              href="/"
              className="flex min-h-11 items-center gap-2 self-start rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Image src="/logos/VFA_logo.webp" alt="" width={36} height={36} />
              <span className="text-subtitle font-display text-fg">
                Virtual Football Alliance
              </span>
            </Link>
            <p className="max-w-xs text-small text-fg-muted">
              <Tr en="A competitive eFootball organisation — leagues, cups and tournaments, run properly." />
            </p>
          </div>

          <div className="flex flex-col divide-y divide-border border-y border-border wide:contents wide:divide-y-0">
            {SITE_GROUPS.map((group) => (
              <TrNav key={group.heading} label={group.heading}>
                <details className="group wide:hidden">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-small font-medium tracking-wide text-fg-muted uppercase focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                    <Tr en={group.heading} />
                    <ChevronDown
                      className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                  </summary>
                  <ul className="grid grid-cols-2 gap-x-4 pb-3">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href} className={LINK}>
                          <Tr en={link.label} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
                <div className="flex flex-col gap-2 phone:hidden">
                  <span className="text-small font-medium tracking-wide text-fg-subtle uppercase">
                    <Tr en={group.heading} />
                  </span>
                  <ul className="flex flex-col gap-1">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href} className={LINK}>
                          <Tr en={link.label} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </TrNav>
            ))}
          </div>
        </div>

        {competitions.length > 0 ? (
          <TrNav
            label="Competitions"
            className="flex flex-col gap-2 wide:gap-3 wide:border-t wide:border-border wide:pt-6"
          >
            <span className="text-small font-medium tracking-wide text-fg-subtle uppercase">
              <Tr en="Competitions" />
            </span>
            <ul className="grid grid-cols-4 gap-2">
              {competitions.map((competition) => {
                const meta = COMPETITION_META[competition.code];
                return (
                  <li key={competition.slug}>
                    <Link
                      href={`/competitions/${competition.slug}`}
                      title={competition.name}
                      style={{ ["--comp" as string]: meta.accentVar }}
                      className="comp-edge flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg bg-bg-raised p-1.5 transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-ring wide:flex-row wide:justify-start wide:gap-3 wide:px-3 wide:py-2"
                    >
                      <Image
                        src={meta.logo}
                        alt=""
                        width={40}
                        height={40}
                        className="size-7 shrink-0 wide:size-10"
                      />
                      <span className="flex min-w-0 flex-col items-center wide:items-start">
                        <span
                          style={{ color: meta.accentVar }}
                          className="text-small font-display font-bold"
                        >
                          {competition.code}
                        </span>
                        {/* The name is the link's accessible name on a phone too. */}
                        <span className="sr-only truncate text-small text-fg-muted wide:not-sr-only">
                          {competition.name}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </TrNav>
        ) : null}

        <div className="flex flex-col gap-1 border-t border-border pt-3 text-small text-fg-subtle wide:flex-row wide:items-center wide:justify-between wide:pt-6">
          <p>
            © <Year /> Virtual Football Alliance. All rights reserved.
          </p>
          <ul className="flex flex-wrap gap-x-4">
            {BOTTOM_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="flex min-h-6 items-center transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                >
                  <Tr en={link.label} />
                </Link>
              </li>
            ))}
            <li>
              <LanguageToggle className="min-h-6 border-0 px-0 text-small text-fg-subtle hover:bg-transparent hover:text-fg pointer-coarse:min-h-11" />
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
