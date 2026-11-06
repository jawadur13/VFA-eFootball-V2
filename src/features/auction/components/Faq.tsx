"use client";

import { useI18n } from "../i18n/context";
import { Reveal, SectionHead } from "./ui";

export function Faq() {
  const { t, n } = useI18n();
  return (
    <section id="faq">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_2fr] lg:py-28">
        <SectionHead kicker={t.faq.kicker} title={t.faq.title} />
        <Reveal>
          <div className="divide-y divide-auc-line overflow-hidden rounded-xl bg-auc-elev">
            {t.faq.items.map((f, i) => (
              <details key={i} className="group">
                <summary className="flex cursor-pointer items-start gap-4 px-5 py-4 transition-colors hover:bg-auc-hover">
                  <span className="display tnum mt-0.5 w-6 shrink-0 text-sm font-bold text-auc-subtle">{n(i + 1)}</span>
                  <span className="flex-1 font-medium text-auc-fg">{f.q}</span>
                  <span aria-hidden className="mt-0.5 text-lg leading-none text-auc-auction transition-transform duration-200 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="px-5 pb-5 pl-[3.75rem] text-sm text-auc-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
