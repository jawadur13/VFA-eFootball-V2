import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Inbox, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageContainer, type PageKind } from "@/components/ui/page-container";
import { SectionHeader } from "@/components/ui/page-header";
import { ResponsiveTable, type Column } from "@/components/ui/responsive-table";
import { LeaderRow, StatRow, StatTile } from "@/components/ui/stat";
import { Surface, type SurfacePad } from "@/components/ui/surface";
import { EmptyState } from "@/components/public/empty-state";
import { FormGuide } from "@/components/public/form-guide";
import { ClubBadge, type ClubBadgeSize } from "@/components/public/team-crest";
import type { Outcome } from "@/lib/competitions";
import { KitChips, KitConfirm, KitSaveBar, KitSelect, KitSheet, KitTabs } from "./kit-client";

/*
  /dev/kit — every Phase 2 component in all its states, with sample data, for
  eyeballing the design system at any size. Never indexed, never in the
  sitemap, and off unless the server was started with VFA_KIT=1.

  The gate reads the env var at request time: under Cache Components a page
  is prerendered at build unless it waits for a request, so `connection()`
  comes first (Next docs, "Runtime Environment Variables"). Otherwise the
  build-time value would be frozen into the prerendered page, and `VFA_KIT=1
  next start` would do nothing. A request-time read must sit under Suspense
  with Cache Components, hence the wrapper.
*/

export const metadata: Metadata = {
  title: "Component kit",
  robots: { index: false, follow: false },
};

export default function KitPage() {
  return (
    <Suspense fallback={null}>
      <GatedKit />
    </Suspense>
  );
}

async function GatedKit() {
  await connection();
  if (process.env.VFA_KIT !== "1") notFound();
  return <Kit />;
}

/* ---------------------------------------------------------------- data */

type Row = {
  pos: number;
  club: string;
  logo: string | null;
  p: number;
  w: number;
  d: number;
  l: number;
  gd: number;
  pts: number;
  form: Outcome[];
};

const ROWS: Row[] = [
  { pos: 1, club: "Blaze Dominion FC", logo: null, p: 18, w: 14, d: 3, l: 1, gd: 31, pts: 45, form: ["W", "W", "D", "W", "W"] },
  { pos: 2, club: "Northern Tide", logo: null, p: 18, w: 12, d: 4, l: 2, gd: 22, pts: 40, form: ["W", "L", "W", "W", "D"] },
  { pos: 3, club: "Crimson Arrows United", logo: "https://invalid-kit.supabase.co/storage/v1/object/public/kit/broken.png", p: 18, w: 11, d: 2, l: 5, gd: 12, pts: 35, form: ["L", "W", "W", "D", "W"] },
  { pos: 4, club: "Dhaka Storm", logo: null, p: 18, w: 8, d: 5, l: 5, gd: 3, pts: 29, form: ["D", "D", "L", "W", "L"] },
  { pos: 5, club: "Riverside Athletic", logo: null, p: 18, w: 4, d: 3, l: 11, gd: -19, pts: 15, form: ["L", "L", "D", "L", "W"] },
];

const COLUMNS: Column<Row>[] = [
  { key: "pos", header: "#", cell: (r) => r.pos, priority: 1, sticky: true, width: "2.5rem", align: "center" },
  {
    key: "club",
    header: "Club",
    priority: 1,
    sticky: true,
    cell: (r) => (
      <span className="flex items-center gap-2">
        <ClubBadge name={r.club} logoUrl={r.logo} size={20} />
        <span className="truncate">{r.club}</span>
      </span>
    ),
  },
  { key: "p", header: "P", cell: (r) => r.p, priority: 2, align: "right" },
  { key: "w", header: "W", cell: (r) => r.w, priority: 3, align: "right" },
  { key: "d", header: "D", cell: (r) => r.d, priority: 3, align: "right" },
  { key: "l", header: "L", cell: (r) => r.l, priority: 3, align: "right" },
  { key: "gd", header: "GD", cell: (r) => (r.gd > 0 ? `+${r.gd}` : r.gd), priority: 2, align: "right" },
  { key: "pts", header: "Pts", cell: (r) => <strong className="text-fg">{r.pts}</strong>, priority: 1, align: "right" },
  { key: "form", header: "Form", cell: (r) => <FormGuide results={r.form} />, priority: 3 },
];

const BADGE_VARIANTS = [
  "default",
  "secondary",
  "destructive",
  "outline",
  "ghost",
  "link",
  "success",
  "warning",
  "danger",
  "gold",
  "live",
  "vpl",
  "vcl",
  "vcc",
  "vss",
] as const;

const BUTTON_VARIANTS = ["default", "destructive", "outline", "secondary", "ghost", "link"] as const;
const BUTTON_SIZES = ["xs", "sm", "default", "lg"] as const;
const CLUB_SIZES: ClubBadgeSize[] = [20, 28, 40, 64, 96];
const PADS: SurfacePad[] = ["none", "sm", "md", "lg"];
const KINDS: PageKind[] = ["reading", "data", "dashboard", "admin"];

/* ------------------------------------------------------------- layout */

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="flex flex-col gap-4 border-t border-border pt-8">
      <h2 id={`${id}-h`} className="text-title font-display text-fg">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <p className="text-small font-medium tracking-wide text-fg-subtle uppercase">{children}</p>;
}

function BadgeRow() {
  return (
    <div className="flex flex-wrap gap-2">
      {BADGE_VARIANTS.map((v) => (
        <Badge key={v} variant={v}>
          {v}
        </Badge>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- page */

function Kit() {
  return (
    <main className="w-full flex-1 py-8">
      <PageContainer kind="dashboard" className="flex flex-col gap-8">
        <header className="flex flex-col gap-3">
          <h1 className="text-display font-display text-fg">Component kit</h1>
          <p className="max-w-prose text-body text-fg-muted">
            Every Phase 2 component in its states, with sample data. Dev only — gated by{" "}
            <code>VFA_KIT=1</code>, not indexed, not in the sitemap. Try <code>?shell=app</code>.
          </p>
          <Variants />
        </header>

        <Section id="buttons" title="Button">
          {BUTTON_VARIANTS.map((v) => (
            <div key={v} className="flex flex-col gap-2">
              <Label>{v}</Label>
              <div className="flex flex-wrap items-center gap-2">
                {BUTTON_SIZES.map((s) => (
                  <Button key={s} variant={v} size={s}>
                    {s}
                  </Button>
                ))}
                <Button variant={v} size="icon" aria-label="Icon button">
                  <Trophy />
                </Button>
                <Button variant={v} disabled>
                  disabled
                </Button>
              </div>
            </div>
          ))}
        </Section>

        <Section id="inputs" title="Input, Select, Tabs">
          <div className="grid gap-4 md:grid-cols-3">
            <label className="flex flex-col gap-1.5 text-body text-fg-body">
              Text input
              <Input placeholder="Search clubs" />
            </label>
            <label className="flex flex-col gap-1.5 text-body text-fg-body">
              Invalid input
              <Input aria-invalid="true" defaultValue="not-a-score" />
            </label>
            <label className="flex flex-col gap-1.5 text-body text-fg-body">
              Disabled input
              <Input disabled defaultValue="Locked" />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <KitSelect />
          </div>
          <KitTabs />
        </Section>

        <Section id="badges" title="Badge">
          <Label>On bg</Label>
          <div className="rounded-xl bg-bg p-4">
            <BadgeRow />
          </div>
          <Label>On elev</Label>
          <div className="rounded-xl bg-bg-elev p-4">
            <BadgeRow />
          </div>
          <Label>On raised</Label>
          <div className="rounded-xl bg-bg-raised p-4">
            <BadgeRow />
          </div>
          <Label>On a striped row</Label>
          <div className="rounded-xl bg-bg-elev">
            <div className="p-4">
              <BadgeRow />
            </div>
            <div className="bg-bg-raised/40 p-4">
              <BadgeRow />
            </div>
          </div>
        </Section>

        <Section id="surfaces" title="Surface">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PADS.map((p) => (
              <Surface key={p} pad={p}>
                <span className="block bg-accent-blue/15 text-body text-fg">level 1 · pad {p}</span>
              </Surface>
            ))}
          </div>
          <Surface pad="lg" className="flex flex-col gap-3">
            <span className="text-body text-fg">level 1 holding level 2</span>
            <div className="grid gap-3 sm:grid-cols-2">
              <Surface level={2}>
                <span className="text-body text-fg">level 2 · default pad</span>
              </Surface>
              <Surface level={2} padded={false} className="p-2">
                <span className="text-body text-fg">level 2 · padded=false (legacy)</span>
              </Surface>
            </div>
          </Surface>
          <Surface interactive className="cursor-pointer">
            <span className="text-body text-fg">interactive — lifts on hover (fine pointers only)</span>
          </Surface>
        </Section>

        <Section id="empty" title="EmptyState">
          <Label>Old form (children only)</Label>
          <EmptyState>No results yet this season.</EmptyState>
          <Label>New form (icon, title, body, two actions)</Label>
          <EmptyState
            icon={Inbox}
            title="No news yet"
            action={{ href: "/", label: "Go home" }}
            secondary={{ href: "/teams", label: "Browse clubs" }}
          >
            When the league posts an article it shows up here.
          </EmptyState>
          <EmptyState title="Title only" />
        </Section>

        <Section id="section-header" title="SectionHeader v2">
          <Surface className="flex flex-col gap-6">
            <SectionHeader title="Plain title" />
            <SectionHeader
              kicker="Season 08"
              title="Top scorers"
              description="The players with the most goals across every competition this season."
              href="/players"
            />
            <SectionHeader
              title="With an action and a custom link"
              href="/news"
              hrefLabel="All news"
              action={<Button size="sm" variant="outline">Filter</Button>}
            />
          </Surface>
        </Section>

        <Section id="table" title="ResponsiveTable">
          <Label>Standings sample (columns drop by container width)</Label>
          <ResponsiveTable
            caption="Sample standings"
            columns={COLUMNS}
            rows={ROWS}
            rowKey={(r) => r.club}
            rowHref={() => "#table"}
            sort={{ key: "pts", dir: "desc" }}
          />
          <Label>Same table in a narrow container (max-w-sm)</Label>
          <div className="max-w-sm">
            <ResponsiveTable caption="Sample standings, narrow" columns={COLUMNS} rows={ROWS} rowKey={(r) => r.club} />
          </div>
          <Label>Card mode (cards below the sm container breakpoint)</Label>
          <ResponsiveTable
            caption="Sample standings, card mode"
            columns={COLUMNS}
            rows={ROWS}
            rowKey={(r) => r.club}
            rowHref={() => "#table"}
            renderCard={(r) => (
              <Surface pad="sm" className="flex items-center gap-3">
                <span className="w-6 text-center text-rank text-fg-subtle">{r.pos}</span>
                <ClubBadge name={r.club} logoUrl={r.logo} size={28} />
                <span className="min-w-0 flex-1 truncate text-body text-fg">{r.club}</span>
                <span className="text-stat text-fg">{r.pts}</span>
              </Surface>
            )}
          />
          <Label>Empty</Label>
          <ResponsiveTable caption="Empty sample" columns={COLUMNS} rows={[]} rowKey={(r) => r.club} />
        </Section>

        <Section id="club-badge" title="ClubBadge">
          <div className="flex flex-wrap items-end gap-4">
            {CLUB_SIZES.map((s) => (
              <div key={s} className="flex flex-col items-center gap-1">
                <ClubBadge name="Blaze Dominion FC" size={s} />
                <span className="text-small text-fg-subtle">{s}</span>
              </div>
            ))}
          </div>
          <Label>Broken logo URL (falls back to the shield)</Label>
          <div className="flex flex-wrap items-end gap-4">
            {CLUB_SIZES.map((s) => (
              <ClubBadge key={s} name="Crimson Arrows United" logoUrl="https://invalid-kit.supabase.co/storage/v1/object/public/kit/missing.png" size={s} />
            ))}
          </div>
        </Section>

        <Section id="form" title="FormGuide">
          <div className="flex flex-col gap-3">
            <FormGuide results={["W", "W", "D", "L", "W"]} />
            <FormGuide results={["L", "L", "L"]} />
            <FormGuide results={["D"]} />
            <FormGuide results={[]} />
            <div className="rounded-md bg-bg-raised/40 p-2">
              <FormGuide results={["W", "D", "L", "W", "D"]} />
            </div>
          </div>
        </Section>

        <Section id="chips" title="ChipGroup">
          <KitChips />
        </Section>

        <Section id="stats" title="StatTile, StatRow, LeaderRow">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <StatTile label="Goals" value={412} />
            <StatTile label="Champion" value="Blaze" tone="gold" hint="Season 07" />
            <StatTile label="Wins" value={14} tone="success" />
            <StatTile label="Draws" value={3} tone="warning" />
            <StatTile label="Losses" value={1} tone="danger" hint="Player of the tournament wraps rather than truncates" />
          </div>
          <StatRow
            items={[
              { label: "Played", value: 18 },
              { label: "Goals for", value: 52 },
              { label: "Goals against", value: 21 },
              { label: "Points", value: 45, tone: "gold" },
            ]}
          />
          <Surface pad="sm" className="max-w-md">
            <ol className="flex flex-col">
              {ROWS.map((r, i) => (
                <li key={r.club}>
                  <LeaderRow
                    rank={i + 1}
                    name={`Sample Player ${i + 1}`}
                    club={{ name: r.club, logoUrl: r.logo }}
                    value={20 - i * 3}
                    valueLabel="goals"
                    href="#stats"
                  />
                </li>
              ))}
            </ol>
          </Surface>
        </Section>

        <Section id="confirm" title="ConfirmAction">
          <KitConfirm />
        </Section>

        <Section id="savebar" title="SaveBar">
          <KitSaveBar />
        </Section>

        <Section id="sheet" title="Sheet">
          <KitSheet />
        </Section>

        <Section id="containers" title="PageContainer kinds">
          <div className="-mx-4 flex flex-col gap-2 sm:-mx-6 lg:-mx-8">
            {KINDS.map((k) => (
              <PageContainer key={k} kind={k}>
                <div className="rounded-md bg-accent-blue/15 p-2 text-small text-fg">{k}</div>
              </PageContainer>
            ))}
          </div>
        </Section>

        <Section id="type" title="Typography scale">
          <div className="flex flex-col gap-3">
            <p className="text-display font-display text-fg">Display — Season 08</p>
            <p className="text-title font-display text-fg">Title — Standings</p>
            <p className="text-subtitle font-display text-fg">Subtitle — Matchday 12</p>
            <p className="text-body text-fg-body">Body — The quick brown fox jumps over the lazy dog.</p>
            <p className="text-small text-fg-muted">Small — Kick-off 21:00, Dhaka time.</p>
            <p className="text-score text-fg tabular-nums">Score 3 – 1</p>
            <p className="text-stat text-fg tabular-nums">Stat 45</p>
            <p className="text-rank text-fg-subtle tabular-nums">Rank 12</p>
            <p className="text-body text-fg-body" lang="bn">
              বাংলা — ভার্চুয়াল ফুটবল অ্যালায়েন্স
            </p>
          </div>
        </Section>
      </PageContainer>
    </main>
  );
}

/** Small boxes, each lit only while its variant applies. */
function Variants() {
  const off = "rounded-md bg-bg-raised px-2 py-1 text-small text-fg-subtle";
  return (
    <div className="flex flex-wrap gap-2" aria-label="Active variants">
      <span className={`${off} phone:bg-success phone:text-bg`}>phone</span>
      <span className={`${off} wide:bg-success wide:text-bg`}>wide</span>
      <span className={`${off} short:bg-success short:text-bg`}>short</span>
      <span className={`${off} app:bg-success app:text-bg`}>app</span>
      <span className={`${off} web:bg-success web:text-bg`}>web</span>
      <span className={`${off} pointer-coarse:bg-success pointer-coarse:text-bg`}>coarse</span>
    </div>
  );
}
