import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Archive,
  ArrowLeftRight,
  Award,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  ChartColumn,
  ChevronRight,
  ExternalLink,
  Handshake,
  Gavel,
  LayoutDashboard,
  ListOrdered,
  LogIn,
  LogOut,
  Medal,
  Network,
  Newspaper,
  Radio,
  Shield,
  ShieldCheck,
  Shuffle,
  Trophy,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { COMPETITION_META } from "@/lib/competitions";
import { getActor, isAdmin } from "@/server/auth";
import { logout } from "@/app/(auth)/actions";
import { getCurrentSeason } from "@/server/public/seasons";
import { listCompetitions } from "@/server/public/competitions";
import { LanguageToggle } from "@/components/public/language-toggle";
import { ThemeToggle } from "@/components/public/theme-toggle";
import { Tr } from "@/components/public/tr";
import { AuctionBidRow } from "./auction-bid-row";
import { CashlyMark } from "@/components/sponsor/cashly-mark";
import { PartnerLink } from "@/components/sponsor/partner";
import { StoreLink, StoreMark } from "@/components/sponsor/store";
import { SPONSOR, STORE, sponsorShown, storeShown } from "@/lib/sponsor";

/*
  The More screen (spec §4.3): in the app there is no footer, so everything the
  footer links to (src/components/public/site-footer.tsx) is here, as a grouped
  settings-style list. Keep the two in step: a link added to the footer belongs
  in one of these groups too.
*/

type Row = { href: string; label: string; icon: LucideIcon };

const MATCHES_AND_TABLES: Row[] = [
  { href: "/matchday", label: "Matchday", icon: Radio },
  { href: "/fixtures", label: "Fixtures", icon: CalendarClock },
  { href: "/results", label: "Results", icon: CalendarCheck },
  { href: "/schedule", label: "Schedule", icon: CalendarDays },
  { href: "/friendlies", label: "Friendlies", icon: Handshake },
  { href: "/standings", label: "Standings", icon: ListOrdered },
  { href: "/stats", label: "Stats", icon: ChartColumn },
  { href: "/records", label: "Records", icon: Award },
  { href: "/competitions", label: "Competitions", icon: Trophy },
];

/*
  Clubs is listed even while it has its own tab: it costs one row, and it means
  the list never changes shape when an auction opens or closes.
*/
const THE_LEAGUE: Row[] = [
  { href: "/teams", label: "Clubs", icon: Shield },
  { href: "/players", label: "Players", icon: Users },
  { href: "/managers", label: "Managers", icon: UserRound },
  { href: "/seasons", label: "Seasons archive", icon: Archive },
  { href: "/honours", label: "Honours", icon: Medal },
  { href: "/news", label: "News", icon: Newspaper },
  { href: "/rules", label: "Rules", icon: BookOpen },
];

// Season 09: how the cups were drawn up, the transfer window's rules, and the auction as it ended.
const SEASON_09: Row[] = [
  { href: "/competitions/vfa-champions-league/draw", label: "VCL draw", icon: Shuffle },
  { href: "/competitions/vfa-crown-cup/bracket", label: "VCC bracket", icon: Network },
  { href: "/transfer-window", label: "Transfer window", icon: ArrowLeftRight },
  { href: "/auction/recap", label: "Auction recap", icon: Gavel },
];

const LOGIN: Row = { href: "/login", label: "Manager login", icon: LogIn };

function Group({
  id,
  heading,
  children,
}: {
  id: string;
  heading: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`more-${id}`} className="flex flex-col gap-2">
      <h2
        id={`more-${id}`}
        className="px-4 text-small font-medium tracking-wide text-fg-subtle uppercase"
      >
        <Tr en={heading} />
      </h2>
      <ul className="divide-y divide-border overflow-hidden rounded-xl bg-bg-elev">{children}</ul>
    </section>
  );
}

function RowLink({
  href,
  label,
  icon: Icon,
  media,
}: {
  href: string;
  label: string;
  icon?: LucideIcon;
  media?: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-14 items-center gap-3 px-4 py-2 text-body text-fg transition-colors hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-bg-raised text-fg-muted">
          {media ?? (Icon ? <Icon className="size-[18px]" aria-hidden="true" /> : null)}
        </span>
        <span className="min-w-0 flex-1 truncate">
          <Tr en={label} />
        </span>
        <ChevronRight className="size-5 shrink-0 text-fg-subtle" aria-hidden="true" />
      </Link>
    </li>
  );
}

/**
 * The current season's competitions, linked one by one as the footer does.
 * Both reads are cached, so this is a cache lookup, not a query.
 */
async function CompetitionGroup() {
  const season = await getCurrentSeason();
  const competitions = season ? await listCompetitions(season.id) : [];
  if (competitions.length === 0) return null;
  return (
    <Group id="competitions" heading="Competitions">
      {competitions.map((competition) => (
        <RowLink
          key={competition.id}
          href={`/competitions/${competition.slug}`}
          label={competition.name}
          media={
            <Image src={COMPETITION_META[competition.code].logo} alt="" width={22} height={22} />
          }
        />
      ))}
    </Group>
  );
}

/**
 * Login, or where a signed-in user works. Who is signed in is request data,
 * so it suspends on its own (showing the login row until it knows).
 */
async function AccountRows() {
  const actor = await getActor();
  if (!actor) return <RowLink {...LOGIN} />;
  const manager = actor.role === "manager";
  const admin = isAdmin(actor);
  /*
    Signed in with nowhere to work (no club, no admin capability): the group
    still says who is signed in, as plain text, and offers Sign out. Not a link
    to /login: the proxy sends a signed-in visitor on from there, back to /.
  */
  if (!manager && !admin) {
    return (
      <>
        <li className="flex min-h-14 items-center gap-3 px-4 py-2 text-body text-fg">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-bg-raised text-fg-muted">
            <UserRound className="size-[18px]" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 truncate">Signed in as {actor.displayName}</span>
        </li>
        <SignOutRow />
      </>
    );
  }
  /*
    A manager's club, and while an auction is open their bidding screen
    (AuctionBidRow shows itself only then): More → Auction is the second
    two-tap route to bidding, beside the Auction tab. Sign out is here for
    everyone signed in, because in the app the dashboard's own header — and
    its Sign out — is replaced by the app bar.
  */
  return (
    <>
      {manager ? (
        <>
          <RowLink href="/dashboard" label="My club" icon={LayoutDashboard} />
          <AuctionBidRow />
        </>
      ) : null}
      {admin ? <RowLink href="/admin" label="Admin" icon={ShieldCheck} /> : null}
      <SignOutRow />
    </>
  );
}

/** The partner: one row, to Cashly in a new tab (src/lib/sponsor.ts). */
function PartnerRow() {
  return (
    <li>
      <PartnerLink
        ownFocus
        className="flex min-h-14 items-center gap-3 px-4 py-2 text-body text-fg transition-colors hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        <CashlyMark animate className="size-8 rounded-lg" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-semibold tracking-tight">{SPONSOR.name}</span>{" "}
          <span className="truncate text-small text-fg-muted">
            <Tr en="Official partner · Your money, beautifully clear" />
          </span>
        </span>
        <ExternalLink className="size-5 shrink-0 text-fg-subtle" aria-hidden="true" />
      </PartnerLink>
    </li>
  );
}

/** The store partner: one row under Cashly's, to the shop in a new tab. */
function StoreRow() {
  return (
    <li>
      <StoreLink
        ownFocus
        className="flex min-h-14 items-center gap-3 px-4 py-2 text-body text-fg transition-colors hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        <StoreMark className="size-8 rounded-lg" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-semibold tracking-tight">{STORE.name}</span>{" "}
          <span className="truncate text-small text-fg-muted">
            <Tr en={STORE.label} />
          </span>
        </span>
        <ExternalLink className="size-5 shrink-0 text-fg-subtle" aria-hidden="true" />
      </StoreLink>
    </li>
  );
}

function SignOutRow() {
  return (
    <li>
      <form action={logout}>
        <button
          type="submit"
          className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left text-body text-fg transition-colors hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-bg-raised text-fg-muted">
            <LogOut className="size-[18px]" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 truncate">
            <Tr en="Sign out" />
          </span>
        </button>
      </form>
    </li>
  );
}

export function MoreScreen() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <Group id="matches" heading="Matches & tables">
        {MATCHES_AND_TABLES.map((row) => (
          <RowLink key={row.href} {...row} />
        ))}
      </Group>

      <CompetitionGroup />

      <Group id="league" heading="The league">
        {THE_LEAGUE.map((row) => (
          <RowLink key={row.href} {...row} />
        ))}
      </Group>

      <Group id="season-09" heading="Season 09">
        {SEASON_09.map((row) => (
          <RowLink key={row.href} {...row} />
        ))}
      </Group>

      <Group id="language" heading="Language">
        <li>
          <LanguageToggle variant="row" />
        </li>
      </Group>

      <Group id="theme" heading="Theme">
        <li>
          <ThemeToggle variant="row" />
        </li>
      </Group>

      <Group id="account" heading="Account">
        <Suspense fallback={<RowLink {...LOGIN} />}>
          <AccountRows />
        </Suspense>
      </Group>

      {sponsorShown("moreScreen") || storeShown("moreScreen") ? (
        <Group
          id="partner"
          heading={sponsorShown("moreScreen") && storeShown("moreScreen") ? "Our partners" : "Our partner"}
        >
          {sponsorShown("moreScreen") ? <PartnerRow /> : null}
          {storeShown("moreScreen") ? <StoreRow /> : null}
        </Group>
      ) : null}

      <section aria-labelledby="more-about" className="flex flex-col gap-2 px-4">
        <h2 id="more-about" className="text-small font-medium tracking-wide text-fg-subtle uppercase">
          <Tr en="About" />
        </h2>
        <div className="flex items-center gap-2">
          <Image src="/logos/VFA_logo.webp" alt="" width={28} height={28} />
          <span className="text-subtitle font-display text-fg">Virtual Football Alliance</span>
        </div>
        <p className="text-small text-fg-muted">
          <Tr en="A competitive eFootball organisation — leagues, cups and tournaments, run properly." />
        </p>
      </section>
    </div>
  );
}
