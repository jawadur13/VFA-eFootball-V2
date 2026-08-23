import { notFound } from "next/navigation";
import { COMPETITION_META } from "@/lib/competitions";

export const metadata = { title: "Design preview — VFA" };

/**
 * Phase 0 of the redesign (docs/design.md).
 *
 * A visual design cannot be verified by reading about it, so this page shows
 * the new tokens and the compositions built on them side by side with what
 * they replace — before a single real screen is touched.
 *
 * **Development only.** It renders nothing in production, so it can never
 * become a page a visitor stumbles onto, and it is deleted once the redesign
 * lands.
 */
export default function DesignPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <span className="text-small tracking-wide text-fg-subtle uppercase">
          Phase 0 · development only
        </span>
        <h1 className="text-display font-display text-fg">Design preview</h1>
        <p className="max-w-2xl text-body text-fg-muted">
          The new tokens, and what they build. Nothing on the real site has
          changed yet beyond the palette itself. Judge the direction here, not
          the wording.
        </p>
      </header>

      <Section
        title="Surfaces"
        note="Three steps, each about 1.26 lighter than the one below. A card should be visible here without any outline — that is the whole test."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Surface name="--bg" className="bg-bg" hint="The page" />
          <Surface name="--bg-elev" className="bg-bg-elev" hint="A card" />
          <Surface name="--bg-raised" className="bg-bg-raised" hint="A card on a card" />
        </div>

        <div className="rounded-xl bg-bg-elev p-4 shadow-e2">
          <p className="text-body text-fg-body">
            A card with no border at all — depth from the surface and a soft
            shadow.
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
        <div className="grid gap-4 sm:grid-cols-2">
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
        title="A match, before and after"
        note="The score is the element. Everything else steps down around it."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <Compare label="Now">
            <div className="rounded-lg border border-border bg-bg-elev p-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-fg-body">Astral Warriors</span>
                <span className="tnum font-semibold text-fg">3 — 1</span>
                <span className="text-fg-body">Beast Era FC</span>
              </div>
              <p className="mt-2 text-xs text-fg-subtle">Gameweek 4 · VFA Premier League</p>
            </div>
          </Compare>

          <Compare label="Proposed">
            <div
              style={{ ["--comp" as string]: COMPETITION_META.VPL.accentVar }}
              className="comp-edge rounded-xl bg-bg-elev p-4 shadow-e1"
            >
              <p className="text-small text-fg-subtle">
                Gameweek 4 · VFA Premier League
              </p>
              <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                <span className="text-body font-medium text-fg">Astral Warriors</span>
                <span className="text-score text-fg">3 — 1</span>
                <span className="text-body text-right font-medium text-fg-muted">
                  Beast Era FC
                </span>
              </div>
            </div>
          </Compare>
        </div>
      </Section>

      <Section
        title="A table, before and after"
        note="Zebra rows instead of a full grid of lines; the position and the points carry weight."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <Compare label="Now">
            <div className="overflow-hidden rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-[var(--table-header)]">
                  <tr className="border-b border-border text-left">
                    <th className="p-2 font-medium">#</th>
                    <th className="p-2 font-medium">Club</th>
                    <th className="p-2 text-center font-medium">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((row) => (
                    <tr key={row.name} className="border-b border-border">
                      <td className="tnum p-2 text-fg-muted">{row.pos}</td>
                      <td className="p-2 text-fg-body">{row.name}</td>
                      <td className="tnum p-2 text-center font-semibold">{row.pts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Compare>

          <Compare label="Proposed">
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
          </Compare>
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

function Compare({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-small tracking-wide text-fg-subtle uppercase">{label}</span>
      {children}
    </div>
  );
}
