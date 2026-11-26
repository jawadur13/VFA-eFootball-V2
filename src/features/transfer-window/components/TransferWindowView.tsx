import type { CSSProperties, ReactNode } from "react";
import {
  ArrowLeftRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  EyeOff,
  Handshake,
  Infinity as InfinityIcon,
  Lock,
  Megaphone,
  Repeat,
  Send,
  ShieldCheck,
  UserRound,
  Users,
  XCircle,
} from "lucide-react";
import { DeadlineCountdown } from "@/components/public/deadline-countdown";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";
import { DIRECT_FEE_RATE, MIN_SQUAD, SWAP_FEE_TK, TRANSFER_DEADLINE, TRANSFER_DEADLINE_TEXT } from "../rules";
import { FeeCalculator } from "./FeeCalculator";
import { SquadChecker } from "./SquadChecker";
import { WindowStatus } from "./WindowStatus";

function Section({ id, n, title, intro, children }: {
  id: string; n?: string; title: string; intro?: ReactNode; children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="tw-reveal flex scroll-mt-24 flex-col gap-5">
      <div className="flex flex-col gap-2">
        {n ? <span className="text-small font-medium tracking-wide text-accent-blue uppercase">{n}</span> : null}
        <h2 id={`${id}-h`} className="text-title font-display text-fg">{title}</h2>
        {intro ? <p className="max-w-3xl text-body text-fg-muted">{intro}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Fact({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-bg-raised/70 p-3 backdrop-blur-sm">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-bg-elev text-accent-blue">{icon}</span>
      <span className="flex min-w-0 flex-col">
        <span className="text-small text-fg-subtle">{label}</span>
        <span className="font-medium text-fg">{value}</span>
      </span>
    </div>
  );
}

/** A club, drawn as a plain shield with its letter: the examples use Club A and Club B, never a real club. */
function ClubMark({ letter, tone }: { letter: string; tone: "blue" | "gold" }) {
  return (
    <span className="flex shrink-0 flex-col items-center gap-1">
      <span
        className={cn(
          "grid size-14 place-items-center rounded-2xl font-display text-subtitle shadow-e1",
          tone === "blue" ? "bg-accent-blue/15 text-accent-blue" : "bg-gold/15 text-badge-gold-fg",
        )}
      >
        {letter}
      </span>
      <span className="text-small text-fg-subtle">Club {letter}</span>
    </span>
  );
}

/** One moving piece in a diagram: a player or a coin, on its own lane. */
function Token({ dir, kind, label, delay = 0 }: { dir: "ltr" | "rtl"; kind: "player" | "coin"; label: string; delay?: number }) {
  const style = { "--tw-token": "2.75rem", animationDelay: `${delay}s` } as CSSProperties;
  return (
    <div className="relative h-11">
      <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-dashed border-border" />
      <span
        style={style}
        className={cn(
          "absolute top-0 grid size-11 place-items-center rounded-full shadow-e2",
          dir === "ltr" ? "tw-travel-ltr" : "tw-travel-rtl",
          kind === "player" ? "bg-accent-blue text-bg" : "bg-gold text-bg",
        )}
      >
        {kind === "player" ? <UserRound className="size-5" aria-hidden="true" /> : <Coins className="size-5" aria-hidden="true" />}
        <span className="absolute -bottom-5 whitespace-nowrap text-[0.6875rem] font-medium text-fg-muted">{label}</span>
      </span>
    </div>
  );
}

function DealDiagram({ kind }: { kind: "swap" | "direct" }) {
  return (
    <div
      role="img"
      aria-label={
        kind === "swap"
          ? "Club A sends Player X and a cash top-up to Club B; Club B sends Player Y to Club A."
          : "Club A sends Player Z to Club B; Club B pays the transfer fee to Club A."
      }
      className="flex items-center gap-3 rounded-xl bg-bg-raised p-4 pb-7"
    >
      <ClubMark letter="A" tone="blue" />
      <div className="flex min-w-0 flex-1 flex-col gap-5" aria-hidden="true">
        {kind === "swap" ? (
          <>
            <Token dir="ltr" kind="player" label="Player X" />
            <Token dir="rtl" kind="player" label="Player Y" />
            <Token dir="ltr" kind="coin" label="+ top-up" delay={0.3} />
          </>
        ) : (
          <>
            <Token dir="ltr" kind="player" label="Player Z" />
            <Token dir="rtl" kind="coin" label="Fee" delay={0.3} />
          </>
        )}
      </div>
      <ClubMark letter="B" tone="gold" />
    </div>
  );
}

function Example({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border-l-4 border-accent-blue bg-bg-raised px-4 py-3">
      <span className="text-small font-medium tracking-wide text-accent-blue uppercase">Example</span>
      <div className="text-body text-fg-body">{children}</div>
    </div>
  );
}

function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex flex-col gap-2 text-body text-fg-body">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

const STEPS: { icon: ReactNode; title: string; text: string }[] = [
  { icon: <Handshake className="size-5" aria-hidden="true" />, title: "Agree", text: "Both clubs agree the terms." },
  { icon: <Send className="size-5" aria-hidden="true" />, title: "Submit", text: "The deal goes to Tournament Management before the deadline." },
  { icon: <ClipboardCheck className="size-5" aria-hidden="true" />, title: "Review", text: "Management checks it, including the 24-player minimum." },
  { icon: <ShieldCheck className="size-5" aria-hidden="true" />, title: "Confirmed", text: "Now it is official, and final." },
  { icon: <Megaphone className="size-5" aria-hidden="true" />, title: "Announce", text: "Only now may the clubs make it public." },
];

const OFFICIAL: { title: string; points: string[] }[] = [
  { title: "Transfer methods", points: [
    "A. Between-team transfers: player-for-player swaps are permitted, cash top-ups are allowed in swap deals, and both clubs must mutually agree to the terms.",
    "B. Direct buy/sell: one club can directly purchase a player from another club. The transfer fee must be mutually agreed by both clubs.",
  ] },
  { title: "Management fees", points: [
    "Management fees apply to every transfer deal.",
    `Direct buy/sell: ${DIRECT_FEE_RATE * 100}% of the transfer fee. Player swap: ${SWAP_FEE_TK} TK (fixed).`,
  ] },
  { title: "Management fee payment", points: [
    "Who pays the management fee is decided mutually by the two clubs.",
    "Clubs may negotiate who pays the fee or agree to share it. Tournament Management will not dictate how the fee is divided.",
  ] },
  { title: "Squad size restrictions", points: [
    `Minimum squad size: ${MIN_SQUAD} players. There is no maximum squad size.`,
    `Any transfer that would leave a club with fewer than ${MIN_SQUAD} players will be cancelled.`,
  ] },
  { title: "Transfer confirmation", points: [
    "Every transfer deal must be submitted to Tournament Management, and both clubs must agree to the deal before submission.",
    "A deal becomes official only after review and confirmation by Tournament Management. Unconfirmed deals will not be recognised as official transfers.",
  ] },
  { title: "Transfer window deadline", points: [
    `Closing: ${TRANSFER_DEADLINE_TEXT}.`,
    "All transfer deals must be submitted before the deadline.",
  ] },
  { title: "Transfer cancellation", points: [
    "All confirmed transfers are irreversible. Once Tournament Management confirms a deal, it is final.",
    "Neither club can cancel or reverse a confirmed transfer, even with mutual agreement.",
  ] },
  { title: "Re-transfer permission", points: [
    "A player who has already been transferred can be transferred again in the same window, with no limit on how many times.",
    "Every later transfer follows the same rules and needs Management approval.",
  ] },
  { title: "Transfer announcements", points: [
    "Clubs may announce transfers publicly only after Tournament Management confirms them.",
    "Unconfirmed deals must stay private; public announcements of them are not permitted.",
  ] },
  { title: "Transfer limit", points: [
    "There is no limit on the number of transfers a club can make: buy, sell or exchange as many players as you wish.",
    `The minimum of ${MIN_SQUAD} players must always be maintained.`,
  ] },
];

export function TransferWindowView() {
  return (
    <div className="flex flex-col gap-14 py-6 sm:py-8">
      {/* Hero */}
      <Surface pad="none" className="relative overflow-hidden">
        <span aria-hidden="true" className="tw-float pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-accent-blue/20 blur-3xl" />
        <span aria-hidden="true" className="tw-float pointer-events-none absolute -bottom-28 -left-20 size-72 rounded-full bg-gold/15 blur-3xl [animation-delay:-3s]" />
        <div className="relative flex flex-col gap-6 p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-3">
            <WindowStatus />
            <span className="text-small font-medium tracking-wide text-fg-subtle uppercase">VFA Season 09 · Pre-season</span>
          </div>
          <div className="flex flex-col gap-3">
            <h1 className="font-display text-[2.25rem] leading-tight text-fg sm:text-[3.25rem]">Transfer Window</h1>
            <p className="font-display text-subtitle tracking-wide text-badge-gold-fg uppercase">Unite. Compete. Dominate.</p>
            <p className="max-w-2xl text-body text-fg-body">
              The Season 09 auction is done, and the pre-season transfer window is open. Clubs can strengthen and reshape their squads
              before the season begins, by swapping players or buying and selling them directly.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-small text-fg-subtle">Closes in</span>
            <DeadlineCountdown deadline={TRANSFER_DEADLINE} />
            <span className="text-small text-fg-muted">{TRANSFER_DEADLINE_TEXT}</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Fact icon={<CalendarClock className="size-5" aria-hidden="true" />} label="Deadline" value="28 Nov, 11:59 PM" />
            <Fact icon={<Users className="size-5" aria-hidden="true" />} label="Minimum squad" value={`${MIN_SQUAD} players`} />
            <Fact icon={<InfinityIcon className="size-5" aria-hidden="true" />} label="Transfer limit" value="None" />
            <Fact icon={<Banknote className="size-5" aria-hidden="true" />} label="Management fee" value={`${DIRECT_FEE_RATE * 100}% · ${SWAP_FEE_TK} TK swap`} />
          </div>
        </div>
      </Surface>

      <Section id="methods" n="Rule 1" title="Two ways to do a deal" intro="Every deal needs both clubs to agree.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Surface as="article" className="flex min-w-0 flex-col gap-4">
            <h3 className="flex items-center gap-2 text-subtitle font-display text-fg">
              <ArrowLeftRight className="size-5 text-accent-blue" aria-hidden="true" /> A. Player swap
            </h3>
            <DealDiagram kind="swap" />
            <Bullets items={["Player-for-player swaps are allowed.", "Cash top-ups are allowed in a swap.", "Both clubs must agree to the terms."]} />
            <Example>
              Club A sends <strong className="text-fg">Player X</strong> plus a <strong className="text-fg">10 TK</strong> top-up; Club B sends{" "}
              <strong className="text-fg">Player Y</strong>. The management fee is a fixed <strong className="text-fg">{SWAP_FEE_TK} TK</strong>, split as the two clubs agree.
            </Example>
          </Surface>
          <Surface as="article" className="flex min-w-0 flex-col gap-4">
            <h3 className="flex items-center gap-2 text-subtitle font-display text-fg">
              <Banknote className="size-5 text-badge-gold-fg" aria-hidden="true" /> B. Direct buy / sell
            </h3>
            <DealDiagram kind="direct" />
            <Bullets items={["One club buys a player outright from another.", "The transfer fee is agreed by both clubs."]} />
            <Example>
              Club B buys <strong className="text-fg">Player Z</strong> from Club A for <strong className="text-fg">40 TK</strong>. The management fee is{" "}
              {DIRECT_FEE_RATE * 100}% of 40 = <strong className="text-fg">6 TK</strong>.
            </Example>
          </Surface>
        </div>
      </Section>

      <Section id="fees" n="Rules 2 and 3" title="Management fees" intro="Every deal carries one. The two clubs decide who pays it, or share it: Tournament Management does not decide that for them.">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_1.2fr]">
          <Surface pad="none" className="overflow-hidden">
            <table className="w-full text-left text-body">
              <caption className="sr-only">Management fee by type of deal</caption>
              <thead className="bg-(--table-header) text-small text-fg-subtle">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Type of deal</th>
                  <th scope="col" className="px-4 py-3 font-medium">Management fee</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-border">
                  <th scope="row" className="px-4 py-3 font-medium text-fg">Direct buy / sell</th>
                  <td className="px-4 py-3 text-fg-body"><strong className="text-fg">{DIRECT_FEE_RATE * 100}%</strong> of the transfer fee</td>
                </tr>
                <tr className="border-t border-border">
                  <th scope="row" className="px-4 py-3 font-medium text-fg">Player swap</th>
                  <td className="px-4 py-3 text-fg-body"><strong className="text-fg">{SWAP_FEE_TK} TK</strong>, fixed</td>
                </tr>
              </tbody>
            </table>
            <div className="flex flex-col gap-2 border-t border-border p-4">
              <span className="text-small font-medium text-fg">Who pays?</span>
              <Bullets items={["The buying club, the selling club, or both: the clubs agree it between them.", "Splitting it is fine, in any share.", "Management will not decide the split."]} />
            </div>
          </Surface>
          <Surface className="flex flex-col gap-4">
            <h3 className="text-subtitle font-display text-fg">Try it</h3>
            <FeeCalculator />
          </Surface>
        </div>
      </Section>

      <Section id="squad" n="Rules 4 and 10" title={`Never below ${MIN_SQUAD} players`} intro={`There is no limit on how many deals a club makes and no maximum squad size, but a deal that would leave a club with fewer than ${MIN_SQUAD} players is cancelled.`}>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.2fr_1fr]">
          <Surface className="flex flex-col gap-4">
            <h3 className="text-subtitle font-display text-fg">Try it</h3>
            <SquadChecker />
          </Surface>
          <div className="flex flex-col gap-3">
            <Example>A club with <strong className="text-fg">25</strong> players sells <strong className="text-fg">1</strong>: 24 left. Allowed.</Example>
            <Example>The same club sells <strong className="text-fg">2</strong> and brings nobody in: 23 left. Cancelled.</Example>
            <Example>A club with exactly <strong className="text-fg">24</strong> swaps one player for one: still 24. Allowed.</Example>
          </div>
        </div>
      </Section>

      <Section id="official" n="Rules 5, 7 and 9" title="How a deal becomes official">
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative">
              <Surface className="flex h-full flex-col gap-3">
                <span className="flex items-center gap-3">
                  <span
                    style={{ "--i": i } as CSSProperties}
                    className={cn(
                      "tw-step grid size-10 shrink-0 place-items-center rounded-full",
                      i === 3 ? "bg-success/15 text-badge-success-fg" : "bg-accent-blue/15 text-accent-blue",
                    )}
                  >
                    {s.icon}
                  </span>
                  <span className="text-small text-fg-subtle tabular-nums">Step {i + 1}</span>
                </span>
                <span className="font-display text-subtitle text-fg">{s.title}</span>
                <span className="text-body text-fg-muted">{s.text}</span>
              </Surface>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Surface className="flex items-start gap-3">
            <EyeOff className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <span className="font-medium text-fg">Before confirmation: keep it private</span>
              <span className="text-body text-fg-muted">An unconfirmed deal is not official, and must not be announced publicly.</span>
            </div>
          </Surface>
          <Surface className="flex items-start gap-3">
            <Lock className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <span className="font-medium text-fg">After confirmation: final</span>
              <span className="text-body text-fg-muted">A confirmed transfer cannot be cancelled or reversed, even if both clubs agree.</span>
            </div>
          </Surface>
        </div>
      </Section>

      <Section id="more" n="Rules 6 and 8" title="Good to know">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Surface className="flex flex-col gap-3">
            <h3 className="flex items-center gap-2 font-display text-subtitle text-fg">
              <CalendarClock className="size-5 text-accent-blue" aria-hidden="true" /> The deadline
            </h3>
            <p className="text-body text-fg-body">
              Every deal must be <strong className="text-fg">submitted</strong> before <strong className="text-fg">{TRANSFER_DEADLINE_TEXT}</strong>.
            </p>
            <DeadlineCountdown deadline={TRANSFER_DEADLINE} />
          </Surface>
          <Surface className="flex flex-col gap-3">
            <h3 className="flex items-center gap-2 font-display text-subtitle text-fg">
              <Repeat className="size-5 text-accent-blue" aria-hidden="true" /> Moving again is fine
            </h3>
            <p className="text-body text-fg-body">A transferred player can be transferred again in the same window, as often as clubs like. Each move is a new deal, with its own approval.</p>
            <div className="flex flex-wrap items-center gap-2 text-small font-medium" aria-label="Example: Player X moves from Club A to Club B, then to Club C">
              <span className="rounded-full bg-accent-blue/15 px-3 py-1 text-accent-blue">Club A</span>
              <span aria-hidden="true" className="text-fg-subtle">→</span>
              <span className="rounded-full bg-gold/15 px-3 py-1 text-badge-gold-fg">Club B</span>
              <span aria-hidden="true" className="text-fg-subtle">→</span>
              <span className="rounded-full bg-success/15 px-3 py-1 text-badge-success-fg">Club C</span>
              <span className="text-fg-muted">Player X, two approved deals</span>
            </div>
          </Surface>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Surface className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
            <span className="text-body text-fg-body"><strong className="text-fg">Do:</strong> post &ldquo;Player X joins Club B&rdquo; after Management confirms it.</span>
          </Surface>
          <Surface className="flex items-start gap-3">
            <XCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
            <span className="text-body text-fg-body"><strong className="text-fg">Don&rsquo;t:</strong> post a deal that is agreed but not yet confirmed.</span>
          </Surface>
        </div>
      </Section>

      <Section id="rules" title="The official guidelines" intro="The full text of the Season 09 pre-season transfer window guidelines.">
        <Surface pad="none">
          <ol>
            {OFFICIAL.map((r, i) => (
              <li key={r.title} className="flex gap-4 border-t border-border px-4 py-4 first:border-t-0 sm:px-6">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-bg-raised font-display text-fg tabular-nums">{i + 1}</span>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <h3 className="font-medium text-fg">{r.title}</h3>
                  {r.points.map((p) => (
                    <p key={p} className="text-body text-fg-muted">{p}</p>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </Surface>
      </Section>
    </div>
  );
}
