import Link from "next/link";
import { COMPETITION_META } from "@/lib/competitions";

export const metadata = { title: "Rules & Regulations — VFA" };

const SECTIONS = [
  {
    title: "Season structure",
    body: [
      "A VFA season runs four competitions in parallel: the Premier League (VPL), Champions League (VCL), Crown Cup (VCC) and Super Shield (VSS).",
      "Every match is played inside a numbered competition week with a fixed submission deadline. Results submitted after a week's deadline may be recorded as postponed at the admins' discretion.",
    ],
  },
  {
    title: "Match results",
    body: [
      "Admins record the final score for every match. Knockout ties may go to extra time and a penalty shoot-out; the winner is derived automatically from the score, away-goals rule (where enabled) and penalties.",
      "Two-legged knockout ties are decided on aggregate across both legs. If aggregate is level, the configured away-goals rule applies, then penalties.",
    ],
  },
  {
    title: "Standings & tie-breakers",
    body: [
      "League and group tables award 3 points for a win and 1 for a draw. Teams are ranked by points, then goal difference, then goals scored, then head-to-head record among the tied teams.",
      "Standings update automatically as results are entered.",
    ],
  },
  {
    title: "Player statistics",
    body: [
      "Goals and assists are recorded per player, per match. Leaderboards aggregate these into top scorers, top assisters and goal involvement, both per competition and combined across the season.",
    ],
  },
];

export default function RulesPage() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">
          Rules &amp; Regulations
        </h1>
        <p className="text-fg-muted">
          How VFA competitions are run, scored and decided.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(
          Object.entries(COMPETITION_META) as [
            keyof typeof COMPETITION_META,
            (typeof COMPETITION_META)[keyof typeof COMPETITION_META],
          ][]
        ).map(([code, meta]) => (
          <div
            key={code}
            className="flex flex-col gap-1 rounded-lg border border-border bg-bg-elev p-4"
          >
            <span
              style={{ color: meta.accentVar }}
              className="font-display text-lg font-bold"
            >
              {code}
            </span>
            <span className="text-sm text-fg-muted">{meta.short}</span>
          </div>
        ))}
      </div>

      {SECTIONS.map((s) => (
        <section key={s.title} className="flex flex-col gap-2">
          <h2 className="font-display text-xl font-bold text-fg">{s.title}</h2>
          {s.body.map((p, i) => (
            <p key={i} className="text-fg-body">
              {p}
            </p>
          ))}
        </section>
      ))}

      <p className="text-sm text-fg-muted">
        Full competition formats are described on each{" "}
        <Link href="/competitions" className="text-accent-blue hover:underline">
          competition page
        </Link>
        .
      </p>
    </div>
  );
}
