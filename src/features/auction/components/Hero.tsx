"use client";

import Image from "next/image";
import { useI18n } from "../i18n/context";
import { AUCTION_BUDGET, RESERVED_BUDGET, TOTAL_BUDGET } from "../lib/auction";
import { CR, cx } from "./ui";

/* 4-3-3, attacking left → right */
const XI: [number, number][] = [
  [26, 100],
  [78, 32], [72, 78], [72, 122], [78, 168],
  [140, 55], [132, 100], [140, 145],
  [210, 40], [222, 100], [210, 160],
];

function SquadSheet() {
  const { t, n } = useI18n();
  return (
    <figure className="relative rounded-xl bg-auc-brand/80 p-4 shadow-[0_12px_32px_rgb(0_0_0/0.4)] ring-1 ring-auc-line backdrop-blur-sm sm:p-5">
      <figcaption className="mb-3 flex items-baseline justify-between gap-3">
        <span className="display text-sm font-semibold">{t.hero.boardTitle}</span>
        <span className="text-xs text-auc-protect">{t.hero.boardNote}</span>
      </figcaption>

      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-auc-subtle">{t.hero.boardXI}</p>
      <svg viewBox="0 0 260 200" className="w-full" role="img" aria-label={t.hero.boardNote}>
        <g fill="none" stroke="rgb(90 165 255 / 0.28)" strokeWidth="1.2">
          <rect x="2" y="2" width="256" height="196" rx="4" />
          <line x1="130" y1="2" x2="130" y2="198" />
          <circle cx="130" cy="100" r="24" />
          <rect x="2" y="55" width="36" height="90" />
          <rect x="2" y="80" width="12" height="40" />
          <rect x="222" y="55" width="36" height="90" />
          <rect x="246" y="80" width="12" height="40" />
          <path d="M38 82 a20 20 0 0 1 0 36" />
          <path d="M222 82 a20 20 0 0 0 0 36" />
        </g>
        {XI.map(([x, y], i) => (
          <g key={i} className="coin-drop" style={{ animationDelay: `${300 + i * 60}ms` }}>
            <circle cx={x} cy={y} r="11" fill="rgb(52 199 123 / 0.16)" stroke="var(--auc-protect)" strokeWidth="1.4" />
            <text x={x} y={y + 3.6} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--auc-protect)" style={{ fontFamily: "var(--auc-font-display)" }}>
              {n(1)}
            </text>
          </g>
        ))}
      </svg>

      <p className="mt-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-auc-subtle">{t.hero.boardBench}</p>
      <ul className="grid grid-cols-13 gap-1" style={{ gridTemplateColumns: "repeat(13, minmax(0, 1fr))" }}>
        {Array.from({ length: 13 }, (_, i) => (
          <li
            key={i}
            className="coin-drop flex aspect-square items-center justify-center rounded-[4px] border border-auc-protect/60 bg-auc-protect/10 text-[10px] font-bold text-auc-protect"
            style={{ animationDelay: `${960 + i * 45}ms` }}
          >
            {n(1)}
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function Hero() {
  const { t, n } = useI18n();
  const stats = [
    { v: TOTAL_BUDGET, label: t.hero.stats.total, color: "text-auc-fg" },
    { v: AUCTION_BUDGET, label: t.hero.stats.auction, color: "text-auc-auction" },
    { v: RESERVED_BUDGET, label: t.hero.stats.protected, color: "text-auc-protect" },
  ];
  return (
    <section id="overview" className="relative overflow-hidden">
      <div aria-hidden className="absolute inset-0">
        <Image src="/logos/VFA_banner.webp" alt="" fill preload sizes="(max-width: 1152px) 100vw, 1152px" className="object-cover object-[70%_50%] opacity-35" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--auc-bg)_25%,rgb(5_13_26/0.82)_60%,rgb(5_13_26/0.6))]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-auc-bg" />
      </div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:gap-12 lg:pb-24 lg:pt-20">
        <div>
          <p className="kicker inline-flex items-center gap-2 rounded-full bg-auc-brand-2/80 px-3 py-1 ring-1 ring-auc-line">
            <span className="h-1.5 w-1.5 rounded-full bg-auc-gold" />
            {t.hero.eyebrow}
          </p>
          <h1 className="display mt-5 text-[2.5rem] font-extrabold sm:text-6xl lg:text-[3.5rem] xl:text-[3.75rem]">
            {t.hero.title.map((line, i) => (
              <span key={i} className={cx("block", i === 2 && "text-auc-gold")}>
                {line}
              </span>
            ))}
          </h1>
          <p className="mt-6 max-w-xl text-base text-auc-muted sm:text-lg">{t.hero.lead}</p>

          <dl className="mt-8 grid max-w-xl grid-cols-3 divide-x divide-auc-line overflow-hidden rounded-xl bg-auc-elev/80 ring-1 ring-auc-line">
            {stats.map((s) => (
              <div key={s.label} className="px-3 py-4 sm:px-5">
                <dt className="text-[11px] leading-snug text-auc-subtle sm:text-xs">{s.label}</dt>
                <dd className={cx("display tnum mt-1.5 text-3xl font-bold sm:text-4xl", s.color)}>
                  {n(s.v)}
                  <CR />
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#rules"
              className="rounded-lg bg-auc-auction px-5 py-3 text-sm font-semibold text-auc-bg shadow-[0_4px_12px_rgb(0_0_0/0.34)] transition hover:brightness-110 active:translate-y-px"
            >
              {t.hero.cta}
            </a>
            <a href="#simulator" className="rounded-lg px-4 py-3 text-sm font-semibold text-auc-fg ring-1 ring-auc-input transition hover:bg-auc-elev">
              {t.hero.ctaSim} →
            </a>
          </div>
        </div>

        <SquadSheet />
      </div>
    </section>
  );
}
