import Link from "next/link";
import Image from "next/image";
import { cacheLife } from "next/cache";
import { COMPETITION_META } from "@/lib/competitions";
import { PAGE_FRAME } from "@/components/ui/page-container";
import { getCurrentSeason } from "@/server/public/seasons";
import { listCompetitions } from "@/server/public/competitions";

/**
 * The copyright year.
 *
 * Under Cache Components, reading the clock in a server component is an error
 * unless the scope is cached — otherwise a prerendered page would freeze
 * whatever year it was built in. A day-long cache is the honest lifetime for
 * something that changes once a year.
 */
async function Year() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

type FooterLink = { href: string; label: string };

const COLUMNS: { heading: string; links: FooterLink[] }[] = [
  {
    heading: "Matches",
    links: [
      { href: "/matchday", label: "Matchday" },
      { href: "/fixtures", label: "Fixtures" },
      { href: "/results", label: "Results" },
      { href: "/schedule", label: "Schedule" },
    ],
  },
  {
    heading: "Tables",
    links: [
      { href: "/standings", label: "Standings" },
      { href: "/stats", label: "Statistics" },
      { href: "/teams", label: "Teams" },
      { href: "/players", label: "Players" },
      { href: "/managers", label: "Managers" },
    ],
  },
  {
    heading: "The league",
    links: [
      { href: "/rules", label: "Rules & regulations" },
      { href: "/honours", label: "Honours" },
      { href: "/seasons", label: "Season archive" },
      { href: "/news", label: "News" },
    ],
  },
];

/**
 * The foot of every public page.
 *
 * It used to be one line with three links. A footer is where a visitor looks
 * when the navigation has not got them where they wanted, so it carries the
 * whole site — including the reference pages that came out of the top bar when
 * it was grouped, which is what makes taking them out of the nav safe.
 *
 * The four competitions get their own row: they are the product, and naming
 * them beats a single "Competitions" link.
 */
export async function SiteFooter() {
  /*
    The four competitions are named, not linked as one word — but a slug
    belongs to a season, not to a competition code, so the links have to come
    from the database. Both reads are cached, and the footer is on every page,
    so this costs one cache lookup rather than a query per render.
  */
  const season = await getCurrentSeason();
  const competitions = season ? await listCompetitions(season.id) : [];

  return (
    <footer className="mt-8 border-t border-border bg-bg-elev pb-24 sm:pb-0 app:hidden">
      <div className={`${PAGE_FRAME} flex flex-col gap-8 py-10`}>
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-3">
            <Link href="/" className="flex items-center gap-2">
              <Image src="/logos/VFA_logo.webp" alt="" width={36} height={36} />
              <span className="text-subtitle font-display text-fg">
                Virtual Football Alliance
              </span>
            </Link>
            <p className="max-w-xs text-small text-fg-muted">
              A competitive eFootball organisation — leagues, cups and tournaments, run
              properly.
            </p>
          </div>

          {COLUMNS.map((column) => (
            <nav
              key={column.heading}
              aria-label={column.heading}
              className="flex flex-col gap-2"
            >
              <span className="text-small font-medium tracking-wide text-fg-subtle uppercase">
                {column.heading}
              </span>
              {column.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-body text-fg-muted transition-colors hover:text-fg"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          ))}
        </div>

        {competitions.length > 0 ? (
          <div className="flex flex-col gap-3 border-t border-border pt-6">
            <span className="text-small font-medium tracking-wide text-fg-subtle uppercase">
              Competitions
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {competitions.map((competition) => {
                const meta = COMPETITION_META[competition.code];
                return (
                  <Link
                    key={competition.id}
                    href={`/competitions/${competition.slug}`}
                    style={{ ["--comp" as string]: meta.accentVar }}
                    className="comp-edge flex items-center gap-3 rounded-lg bg-bg-raised px-3 py-2 transition-colors hover:bg-bg-hover"
                  >
                    <Image src={meta.logo} alt="" width={28} height={28} />
                    <span className="flex min-w-0 flex-col">
                      <span
                        style={{ color: meta.accentVar }}
                        className="text-small font-display font-bold"
                      >
                        {competition.code}
                      </span>
                      <span className="truncate text-small text-fg-muted">
                        {competition.name}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-2 border-t border-border pt-6 text-small text-fg-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <Year /> Virtual Football Alliance. All rights reserved.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link href="/rules" className="transition-colors hover:text-fg">
              Rules
            </Link>
            <Link href="/records" className="transition-colors hover:text-fg">
              Records
            </Link>
            <Link href="/seasons" className="transition-colors hover:text-fg">
              Archive
            </Link>
            <Link href="/login" className="transition-colors hover:text-fg">
              Manager login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
