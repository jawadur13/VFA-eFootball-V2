import { notFound } from "next/navigation";
import { COMPETITION_META } from "@/lib/competitions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Design preview — VFA" };

/**
 * The design system, on one page (docs/08-design-system.md).
 *
 * It began as Phase 0 of the redesign — a way to judge the direction before
 * a single real screen was touched — and showed each piece beside what it
 * replaced. Those comparisons are gone: the sweeps that followed restyled
 * their "Now" halves too, so they ended up comparing the new design against
 * itself while still reading as evidence.
 *
 * What is left is worth keeping. A written design system goes stale the
 * moment a token moves; this one is built from the same tokens the site is,
 * so it cannot describe something the site no longer does.
 *
 * **Development only.** It renders nothing in production, so it can never
 * become a page a visitor stumbles onto.
 */
export default function DesignPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <span className="text-small tracking-wide text-fg-subtle uppercase">
          Development only
        </span>
        <h1 className="text-display font-display text-fg">Design system</h1>
        <p className="max-w-2xl text-body text-fg-muted">
          Every token the site is built from, rendered by the site itself. The colour
          pairs here are the ones <code>npm run ui:contrast</code> measures.
        </p>
      </header>

      <Section
        title="Surfaces"
        note="Three steps, each about 1.26 lighter than the one below. A card should be visible here without any outline — that is the whole test."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Surface name="--bg" className="bg-bg" hint="The page" />
          <Surface name="--bg-elev" className="bg-bg-elev" hint="A card" />
          <Surface name="--bg-raised" className="bg-bg-raised" hint="A card on a card" />
        </div>

        <div className="rounded-xl bg-bg-elev p-4 shadow-e2">
          <p className="text-body text-fg-body">
            A card with no border at all — depth from the surface and a soft shadow.
          </p>
          <div className="mt-3 rounded-lg bg-bg-raised p-3">
            <p className="text-small text-fg-subtle">
              And one nested inside it. Both readable, neither outlined.
            </p>
          </div>
        </div>
      </Section>

      <Section
        title="Type"
        note="The three numeric roles are the new part, and the reason a table stops reading like a spreadsheet."
      >
        <div className="flex flex-col gap-3 rounded-xl bg-bg-elev p-5">
          <p className="text-display font-display text-fg">Display · page title</p>
          <p className="text-title font-display text-fg">Title · section heading</p>
          <p className="text-subtitle font-display text-fg">Subtitle · card heading</p>
          <p className="text-body text-fg-body">
            Body · the prose of a rule point, an article, a table cell.
          </p>
          <p className="text-small text-fg-subtle">Small · captions and metadata</p>
          <div className="mt-2 flex flex-wrap items-end gap-6 border-t border-border pt-4">
            <span className="text-score text-fg">3 — 1</span>
            <span className="text-stat text-fg">27</span>
            <span className="text-rank text-fg-muted">4th</span>
            <span className="self-center text-small text-fg-subtle">
              Score · Stat · Rank, all tabular
            </span>
          </div>
        </div>
      </Section>

      <Section
        title="Competition colour"
        note="A wash across the header and a 3px edge, so a page says which competition it belongs to before you read a word."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(
            Object.entries(COMPETITION_META) as [
              keyof typeof COMPETITION_META,
              (typeof COMPETITION_META)[keyof typeof COMPETITION_META],
            ][]
          ).map(([code, meta]) => (
            <div
              key={code}
              style={{ ["--comp" as string]: meta.accentVar }}
              className="comp-wash comp-edge overflow-hidden rounded-xl bg-bg-elev p-4 shadow-e1"
            >
              <p className="text-subtitle font-display text-fg">{code}</p>
              <p className="text-small text-fg-muted">{meta.short}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section
        title="A match"
        note="The score is the element. Everything else steps down around it, and the left edge says which competition it belongs to."
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div
            style={{ ["--comp" as string]: COMPETITION_META.VPL.accentVar }}
            className="comp-edge rounded-xl bg-bg-elev p-4 shadow-e1"
          >
            <p className="text-small text-fg-subtle">Gameweek 4 · VFA Premier League</p>
            <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
              <span className="text-body font-medium text-fg">Astral Warriors</span>
              <span className="text-score text-fg">3 — 1</span>
              <span className="text-body text-right font-medium text-fg-muted">
                Beast Era FC
              </span>
            </div>
          </div>
        </div>
      </Section>

      <Section
        title="A table"
        note="Zebra rows instead of a full grid of lines; the position and the points carry weight of their own."
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="overflow-hidden rounded-xl bg-bg-elev shadow-e1">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="p-3 text-small font-medium text-fg-subtle">#</th>
                  <th className="p-3 text-small font-medium text-fg-subtle">Club</th>
                  <th className="p-3 text-center text-small font-medium text-fg-subtle">
                    Pts
                  </th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row, index) => (
                  <tr
                    key={row.name}
                    className={index % 2 === 1 ? "bg-bg-raised/40" : undefined}
                  >
                    <td className="p-3 text-rank text-fg-muted">{row.pos}</td>
                    <td className="p-3 text-body text-fg">{row.name}</td>
                    <td className="p-3 text-center text-stat text-fg">{row.pts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Section>

      <Section
        title="Controls and states"
        note="Every pair here was measured. Six of them failed the first time the check ran, and the default button's own label was the worst of them at 2.54:1."
      >
        <div className="flex flex-col gap-4 rounded-xl bg-bg-elev p-5 shadow-e1">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Default</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="destructive">Destructive</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-body text-success">Won</span>
            <span className="text-body text-danger">Error message</span>
            <span className="text-body text-warning">Needs attention</span>
            <a href="#" className="text-body text-accent-blue hover:underline">
              A link inside a card
            </a>
          </div>
          <div className="rounded-lg bg-bg-raised p-4">
            <p className="text-small text-fg-subtle">
              The same four again, on the surface they are hardest to read on — and on the
              hover state above it.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <span className="text-body text-success">Won</span>
              <span className="text-body text-danger">Error message</span>
              <span className="text-body text-warning">Needs attention</span>
              <a href="#" className="text-body text-accent-blue hover:underline">
                A link
              </a>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-4 rounded-md bg-bg-hover p-2">
              <span className="text-body text-success">Won</span>
              <span className="text-body text-danger">Error message</span>
              <span className="text-body text-warning">Needs attention</span>
              <a href="#" className="text-body text-accent-blue hover:underline">
                A link
              </a>
            </div>
          </div>
          <p className="text-small text-fg-subtle">
            Tab through this section — the focus ring is 2px of --ring with a 2px offset,
            and has to be findable on every one of these surfaces.
          </p>
        </div>
      </Section>

      <Section
        title="Spacing"
        note="One rhythm — 4, 8, 12, 16, 24, 32, 48 — instead of the uniform 24 used almost everywhere today."
      >
        <div className="flex flex-wrap items-end gap-4">
          {["1", "2", "3", "4", "6", "8", "10"].map((step) => (
            <div key={step} className="flex flex-col items-center gap-2">
              <div
                className="w-6 rounded bg-accent-blue/70"
                style={{ height: `var(--space-${step})` }}
              />
              <span className="text-small text-fg-subtle">{step}</span>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

const ROWS = [
  { pos: 1, name: "Astral Warriors", pts: 27 },
  { pos: 2, name: "Blaze Dominion FC", pts: 24 },
  { pos: 3, name: "Mystic Spyder", pts: 22 },
];

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-title font-display text-fg">{title}</h2>
        <p className="max-w-2xl text-small text-fg-muted">{note}</p>
      </div>
      {children}
    </section>
  );
}

function Surface({
  name,
  className,
  hint,
}: {
  name: string;
  className: string;
  hint: string;
}) {
  return (
    <div className={`flex flex-col gap-1 rounded-xl p-5 ${className}`}>
      <span className="text-small text-fg">{name}</span>
      <span className="text-small text-fg-muted">{hint}</span>
      <span className="text-small text-fg-subtle">subtle text reads here</span>
    </div>
  );
}
