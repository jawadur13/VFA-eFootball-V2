import Link from "next/link";
import { Flame, Gavel, Shield, Sparkles, Trophy, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { StatRow } from "@/components/ui/stat";
import { Surface } from "@/components/ui/surface";
import { ClubBadge } from "@/components/public/team-crest";
import { PlayerAvatar } from "@/components/public/player-avatar";
import { cn } from "@/lib/utils";
import type { Position } from "@/features/auction-live/lib/engine";
import type { AuctionRecap } from "@/server/public/auction-recap";
import { cr, type RecapBuy, type RecapClub, type RecapClubRef } from "../recap";

const nf = new Intl.NumberFormat("en-GB");

/** One hue per position, from the badge kit (each tint is contrast-checked on every surface). */
const POS: Record<Position, { name: string; badge: "vss" | "vpl" | "vcl" | "vcc"; bar: string }> = {
  GK: { name: "Goalkeepers", badge: "vss", bar: "bg-comp-vss" },
  DF: { name: "Defenders", badge: "vpl", bar: "bg-comp-vpl" },
  MF: { name: "Midfielders", badge: "vcl", bar: "bg-comp-vcl" },
  FW: { name: "Forwards", badge: "vcc", bar: "bg-comp-vcc" },
};

function Pos({ p }: { p: Position }) {
  return <Badge variant={POS[p].badge} className="tnum">{p}</Badge>;
}

function Club({ club, size = 20, className }: { club: RecapClubRef; size?: 20 | 28 | 40; className?: string }) {
  const inner = (
    <>
      <ClubBadge name={club.name} logoUrl={club.logoUrl} size={size} />
      <span className="min-w-0 truncate">{club.name}</span>
    </>
  );
  const cls = cn("inline-flex min-w-0 items-center gap-2", className);
  return club.slug ? (
    <Link href={`/teams/${club.slug}`} className={cn(cls, "hover:text-fg hover:underline")}>{inner}</Link>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

function Price({ tenths, className }: { tenths: number; className?: string }) {
  return (
    <span className={cn("tnum font-display whitespace-nowrap text-fg", className)}>
      {cr(tenths)} <span className="text-small font-normal text-fg-subtle">CR</span>
    </span>
  );
}

/** A thin bar for a share of something; the number it shows is always written next to it. */
function Bar({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <span aria-hidden="true" className="block h-1.5 w-full overflow-hidden rounded-full bg-bg-raised">
      <span className={cn("block h-full rounded-full", className ?? "bg-accent-blue")} style={{ width: `${pct}%` }} />
    </span>
  );
}

function Section({ id, icon, title, description, children }: {
  id: string; icon: ReactNode; title: string; description?: string; children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-h`} className="flex scroll-mt-24 flex-col gap-4" id={id}>
      <SectionHeader
        title={<span id={`${id}-h`} className="inline-flex items-center gap-2">{icon}{title}</span>}
        description={description}
      />
      {children}
    </section>
  );
}

/** The record buy, large, with the next two beside it. */
function Podium({ buys }: { buys: RecapBuy[] }) {
  const [first, ...rest] = buys;
  if (!first) return null;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Surface pad="lg" className="relative flex min-w-0 flex-col gap-4 overflow-hidden sm:flex-row sm:items-center">
        <span aria-hidden="true" className="pointer-events-none absolute -top-16 -right-16 size-56 rounded-full bg-gold/10 blur-2xl" />
        <PlayerAvatar name={first.playerName} photoUrl={first.photoUrl} size={112} className="ring-2 ring-gold/60 rounded-full" />
        <div className="flex min-w-0 flex-col gap-2">
          <span className="inline-flex items-center gap-1.5 text-small font-medium tracking-wide text-badge-gold-fg uppercase">
            <Trophy className="size-4" aria-hidden="true" /> Record buy
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-title font-display text-fg">{first.playerName}</span>
            <Pos p={first.position} />
          </span>
          <Club club={first.club} size={28} className="text-body text-fg-body" />
          <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="tnum font-display text-[2.5rem] leading-none text-badge-gold-fg">
              {cr(first.priceTenths)}<span className="ml-1 text-subtitle">CR</span>
            </span>
            <span className="text-small text-fg-subtle">
              {nf.format(first.bids)} bids · {first.clubsBidding} {first.clubsBidding === 1 ? "club" : "clubs"} chasing
            </span>
          </span>
        </div>
      </Surface>
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1" start={2}>
        {rest.slice(0, 2).map((b, i) => (
          <Surface as="li" key={b.lotId} className="flex items-center gap-3">
            <span className="text-rank w-5 shrink-0 text-center text-fg-subtle tnum">{i + 2}</span>
            <PlayerAvatar name={b.playerName} photoUrl={b.photoUrl} size={56} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2 font-medium text-fg">{b.playerName} <Pos p={b.position} /></span>
              <Club club={b.club} className="text-small text-fg-muted" />
            </span>
            <Price tenths={b.priceTenths} className="text-subtitle" />
          </Surface>
        ))}
      </ol>
    </div>
  );
}

function TopTen({ buys }: { buys: RecapBuy[] }) {
  const max = buys[0]?.priceTenths ?? 0;
  return (
    <Surface pad="none">
      <ol>
        {buys.map((b, i) => (
          <li key={b.lotId} className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0 sm:px-5">
            <span className="text-rank w-6 shrink-0 text-center text-fg-subtle tnum">{i + 1}</span>
            <PlayerAvatar name={b.playerName} photoUrl={b.photoUrl} size={40} />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-medium text-fg">{b.playerName}</span>
                <Pos p={b.position} />
                <Club club={b.club} className="text-small text-fg-muted" />
              </span>
              <Bar value={b.priceTenths} max={max} className={POS[b.position].bar} />
            </span>
            <Price tenths={b.priceTenths} className="text-subtitle" />
          </li>
        ))}
      </ol>
    </Surface>
  );
}

function Positions({ recap }: { recap: AuctionRecap["recap"] }) {
  const total = recap.positions.reduce((s, p) => s + p.totalTenths, 0);
  return (
    <div className="flex flex-col gap-4">
      <Surface className="flex flex-col gap-3">
        <span className="text-small text-fg-subtle">Where the money went</span>
        <span aria-hidden="true" className="flex h-3 w-full overflow-hidden rounded-full bg-bg-raised">
          {recap.positions.map((p) => (
            <span key={p.position} className={POS[p.position].bar} style={{ width: `${total ? (p.totalTenths / total) * 100 : 0}%` }} />
          ))}
        </span>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-small text-fg-body sm:grid-cols-4">
          {recap.positions.map((p) => (
            <li key={p.position} className="flex items-center gap-2">
              <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", POS[p.position].bar)} />
              {POS[p.position].name}: <span className="tnum text-fg">{cr(p.totalTenths)} CR</span>
              <span className="text-fg-subtle tnum">({total ? Math.round((p.totalTenths / total) * 100) : 0}%)</span>
            </li>
          ))}
        </ul>
      </Surface>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {recap.positions.map((p) => (
          <Surface as="article" key={p.position} className="flex min-w-0 flex-col gap-3" aria-labelledby={`pos-${p.position}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 id={`pos-${p.position}`} className="text-subtitle font-display text-fg">{POS[p.position].name}</h3>
              <Pos p={p.position} />
            </div>
            <p className="text-small text-fg-muted tnum">
              {nf.format(p.sold)} sold · {cr(p.averageTenths)} CR on average
            </p>
            <ol className="flex flex-col gap-2">
              {p.top.map((b, i) => (
                <li key={b.lotId} className="flex items-center gap-2">
                  <span className="w-4 shrink-0 text-center text-small text-fg-subtle tnum">{i + 1}</span>
                  <PlayerAvatar name={b.playerName} photoUrl={b.photoUrl} size={32} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body font-medium text-fg">{b.playerName}</span>
                    <Club club={b.club} className="text-small text-fg-muted" />
                  </span>
                  <Price tenths={b.priceTenths} />
                </li>
              ))}
            </ol>
          </Surface>
        ))}
      </div>
    </div>
  );
}

function Wars({ recap }: { recap: AuctionRecap["recap"] }) {
  const max = recap.biggestWars[0]?.bids ?? 0;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
      <Surface pad="none">
        <ol>
          {recap.biggestWars.map((b) => (
            <li key={b.lotId} className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0 sm:px-5">
              <span className="flex w-14 shrink-0 flex-col items-center">
                <span className="tnum font-display text-title leading-none text-fg">{b.bids}</span>
                <span className="text-small text-fg-subtle">bids</span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-medium text-fg">{b.playerName}</span>
                  <Pos p={b.position} />
                  <span className="text-small text-fg-subtle">{b.clubsBidding} clubs</span>
                </span>
                <Bar value={b.bids} max={max} className="bg-danger" />
                <span className="flex flex-wrap items-center gap-x-1.5 text-small text-fg-muted">
                  Won by <Club club={b.club} /> for <span className="tnum text-fg">{cr(b.priceTenths)} CR</span>
                </span>
              </span>
            </li>
          ))}
        </ol>
      </Surface>
      <div className="flex flex-col gap-4">
        <Surface className="flex flex-col gap-3">
          <h3 className="text-subtitle font-display text-fg">Most clubs on one player</h3>
          <ul className="flex flex-col gap-2">
            {recap.widestRaces.map((b) => (
              <li key={b.lotId} className="flex items-center gap-2">
                <PlayerAvatar name={b.playerName} photoUrl={b.photoUrl} size={32} />
                <span className="min-w-0 flex-1 truncate font-medium text-fg">{b.playerName}</span>
                <span className="tnum text-small text-fg-muted">{b.clubsBidding} clubs</span>
              </li>
            ))}
          </ul>
        </Surface>
        {recap.mostActive ? (
          <Surface className="flex items-center gap-3">
            <ClubBadge name={recap.mostActive.name} logoUrl={recap.mostActive.logoUrl} size={40} />
            <span className="flex min-w-0 flex-col">
              <span className="text-small text-fg-subtle">Most active bidder</span>
              <span className="truncate font-medium text-fg">{recap.mostActive.name}</span>
            </span>
            <span className="ml-auto flex flex-col items-end">
              <span className="tnum font-display text-title leading-none text-fg">{nf.format(recap.mostActive.bids)}</span>
              <span className="text-small text-fg-subtle">bids</span>
            </span>
          </Surface>
        ) : null}
      </div>
    </div>
  );
}

function ClubCard({ club }: { club: RecapClub }) {
  const split = (["GK", "DF", "MF", "FW"] as Position[]).map((p) => ({ p, n: club.byPosition[p] }));
  return (
    <Surface as="article" className="flex min-w-0 flex-col gap-4" aria-labelledby={`club-${club.teamId}`}>
      <header className="flex items-center gap-3">
        <ClubBadge name={club.name} logoUrl={club.logoUrl} size={40} />
        <span className="flex min-w-0 flex-1 flex-col">
          <h3 id={`club-${club.teamId}`} className="truncate text-subtitle font-display text-fg">
            {club.slug ? <Link href={`/teams/${club.slug}`} className="hover:underline">{club.name}</Link> : club.name}
          </h3>
          <span className="text-small text-fg-muted tnum">
            {club.squad} players · {club.bought} bought{club.retained.length ? ` · ${club.retained.length} retained` : ""}
          </span>
        </span>
      </header>

      <div className="flex flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-2 text-small">
          <span className="text-fg-subtle">Spent</span>
          <span className="tnum text-fg-body">
            <span className="font-display text-subtitle text-fg">{cr(club.spentTenths)}</span> of {cr(club.budgetTenths)} CR
          </span>
        </span>
        <Bar value={club.spentTenths} max={club.budgetTenths} className="bg-gold" />
        <span className="text-small text-fg-subtle tnum">{cr(club.leftTenths)} CR left · {nf.format(club.bids)} bids</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <span aria-hidden="true" className="flex h-2 w-full overflow-hidden rounded-full bg-bg-raised">
          {split.map(({ p, n }) => (
            <span key={p} className={POS[p].bar} style={{ width: `${club.squad ? (n / club.squad) * 100 : 0}%` }} />
          ))}
        </span>
        <span className="flex flex-wrap gap-x-3 gap-y-1 text-small text-fg-body tnum">
          {split.map(({ p, n }) => (
            <span key={p} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={cn("size-2 rounded-full", POS[p].bar)} />{p} {n}
            </span>
          ))}
        </span>
      </div>

      {club.retained.length ? (
        <div className="flex flex-wrap items-center gap-2 text-small">
          <span className="text-fg-subtle">Retained</span>
          {club.retained.map((k) => (
            <Badge key={k.playerName} variant="gold">{k.playerName}</Badge>
          ))}
        </div>
      ) : null}

      <ol className="flex flex-col gap-2">
        {club.buys.slice(0, 3).map((b) => (
          <li key={b.lotId} className="flex items-center gap-2">
            <PlayerAvatar name={b.playerName} photoUrl={b.photoUrl} size={32} />
            <span className="min-w-0 flex-1 truncate font-medium text-fg">{b.playerName}</span>
            <Pos p={b.position} />
            <Price tenths={b.priceTenths} />
          </li>
        ))}
      </ol>

      <details className="group rounded-lg bg-bg-raised">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 text-body text-fg-body hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          Full squad ({club.squad})
          <span aria-hidden="true" className="transition-transform group-open:rotate-180">▾</span>
        </summary>
        <ul className="flex flex-col px-3 pb-3 text-small">
          {club.retained.map((k) => (
            <li key={`k-${k.playerName}`} className="flex items-center justify-between gap-2 border-t border-border py-1.5">
              <span className="flex min-w-0 items-center gap-2"><Pos p={k.position} /><span className="truncate text-fg">{k.playerName}</span></span>
              <span className="text-badge-gold-fg">Retained</span>
            </li>
          ))}
          {club.buys.map((b) => (
            <li key={b.lotId} className="flex items-center justify-between gap-2 border-t border-border py-1.5">
              <span className="flex min-w-0 items-center gap-2"><Pos p={b.position} /><span className="truncate text-fg">{b.playerName}</span></span>
              <span className="tnum text-fg-body">{cr(b.priceTenths)} CR</span>
            </li>
          ))}
        </ul>
      </details>
    </Surface>
  );
}

function Categories({ recap }: { recap: AuctionRecap["recap"] }) {
  return (
    <Surface pad="none" className="overflow-x-auto">
      <table className="w-full min-w-[32rem] text-left text-body">
        <caption className="sr-only">Sales by category</caption>
        <thead className="bg-(--table-header) text-small text-fg-subtle">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">Category</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">Sold</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">Unsold</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">Average</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">Top price</th>
          </tr>
        </thead>
        <tbody className="tnum">
          {recap.categories.map((c) => (
            <tr key={c.name} className="border-t border-border">
              <th scope="row" className="px-4 py-2 font-medium text-fg">{c.name}</th>
              <td className="px-4 py-2 text-right text-fg-body">{c.sold}</td>
              <td className="px-4 py-2 text-right text-fg-body">{c.unsold}</td>
              <td className="px-4 py-2 text-right text-fg-body">{c.sold ? `${cr(c.averageTenths)} CR` : "–"}</td>
              <td className="px-4 py-2 text-right text-fg">{c.sold ? `${cr(c.topTenths)} CR` : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Surface>
  );
}

export function RecapView({ data }: { data: AuctionRecap }) {
  const { recap: r, seasonName } = data;
  const t = r.totals;
  return (
    <div className="flex flex-col gap-10 py-6 sm:py-8">
      <PageHeader
        back={{ href: "/auction", label: "Auction" }}
        title={`${seasonName} auction recap`}
        description={`${nf.format(t.bids)} bids, ${t.clubs} clubs and ${nf.format(t.sold)} players sold. Every buy, every bidding war and every squad, from the auction itself.`}
        meta={data.status === "confirmed" ? <Badge variant="success">Squads confirmed</Badge> : null}
      />

      <div className="flex flex-col gap-3">
        <StatRow
          items={[
            { label: "Players sold", value: nf.format(t.sold), hint: `of ${nf.format(t.pool)} in the pool` },
            { label: "Total spent", value: `${cr(t.spentTenths)} CR`, hint: `${cr(t.averageTenths)} CR on average` },
            { label: "Bids placed", value: nf.format(t.bids), hint: `${t.clubs} clubs bidding` },
            { label: "Unsold", value: nf.format(t.unsold), hint: `${t.retained} retained before the auction` },
          ]}
        />
        <p className="text-small text-fg-subtle">
          {t.tenPlus} players went for 10 CR or more; {t.atOpening} for the 1.0 CR opening bid.
        </p>
      </div>

      <Section id="top" icon={<Trophy className="size-5 text-gold" aria-hidden="true" />} title="The biggest buys">
        <Podium buys={r.topBuys} />
        <TopTen buys={r.topBuys} />
      </Section>

      <Section id="positions" icon={<Shield className="size-5 text-accent-blue" aria-hidden="true" />} title="By position"
        description="The three dearest at each position, and how the money split.">
        <Positions recap={r} />
      </Section>

      <Section id="wars" icon={<Flame className="size-5 text-danger" aria-hidden="true" />} title="The bidding wars"
        description="The players who drew the most bids.">
        <Wars recap={r} />
      </Section>

      <Section id="clubs" icon={<Users className="size-5 text-accent-blue" aria-hidden="true" />} title="Club by club"
        description="Ordered by money spent. Open a card for the full squad.">
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {r.clubs.map((c) => <ClubCard key={c.teamId} club={c} />)}
        </div>
      </Section>

      {r.categories.length ? (
        <Section id="categories" icon={<Sparkles className="size-5 text-gold" aria-hidden="true" />} title="By category">
          <Categories recap={r} />
        </Section>
      ) : null}

      <p className="flex items-center gap-2 text-small text-fg-subtle">
        <Gavel className="size-4 shrink-0" aria-hidden="true" />
        Prices are in CR. Retained players were kept by their clubs before the auction and cost from the budget, not a bid.
      </p>
    </div>
  );
}
