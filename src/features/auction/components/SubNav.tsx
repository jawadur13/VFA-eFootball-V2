"use client";

import { useEffect, useState } from "react";
import { useI18n } from "../i18n/context";
import { cx } from "./ui";
import { liveBn, liveEn } from "../i18n/live";

const LINKS = ["overview", "rules", "retention", "simulator", "scenarios", "live", "faq"] as const;

/**
 * The explainer's own top bar, reduced to what the site header does not do:
 * the section links and the language switch. It sticks just under the site
 * header, whose height is measured rather than assumed — the header grows on a
 * phone (a 44px menu button) and in an installed app (the safe-area inset).
 */
export function SubNav() {
  const { t, lang, toggle } = useI18n();
  // "live" has its own copy file, so en.ts / bn.ts stay identical to the source.
  const label = (id: (typeof LINKS)[number]) =>
    id === "live" ? (lang === "bn" ? liveBn : liveEn).nav : t.nav[id];
  const [active, setActive] = useState<string>("overview");
  const [top, setTop] = useState<number | null>(null);

  useEffect(() => {
    const sections = LINKS.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.25, 0.5] },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    /*
      The site header streams in behind its own Suspense boundary, so it may
      not exist yet when this mounts: watch the document until it appears,
      then follow its size.
    */
    let ro: ResizeObserver | null = null;
    const attach = () => {
      const header = document.querySelector<HTMLElement>("body header.sticky");
      if (!header) return false;
      ro = new ResizeObserver(() => setTop(header.offsetHeight));
      ro.observe(header);
      return true;
    };
    if (attach()) return () => ro?.disconnect();
    const mo = new MutationObserver(() => {
      if (attach()) mo.disconnect();
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      ro?.disconnect();
    };
  }, []);

  return (
    <div
      className={cx(
        "sticky z-30 border-b border-border/60 bg-bg/90 backdrop-blur-md",
        top === null && "top-[69px] lg:top-[61px]",
      )}
      style={top === null ? undefined : { top }}
    >
      <div className="mx-auto flex h-12 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <span className="display hidden shrink-0 text-sm font-bold md:block">{t.nav.product}</span>
        <nav aria-label="Sections" className="no-scrollbar -mx-1 flex min-w-0 flex-1 justify-start overflow-x-auto md:justify-center">
          <ul className="flex gap-0.5 px-1">
            {LINKS.map((id) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  aria-current={active === id ? "true" : undefined}
                  className={cx(
                    "flex items-center pointer-coarse:min-h-11 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors sm:px-3 sm:text-sm",
                    active === id ? "bg-brand-2 text-fg" : "text-fg-muted hover:bg-bg-elev hover:text-fg",
                  )}
                >
                  {label(id)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <button
          type="button"
          onClick={toggle}
          aria-label={t.nav.switchLabel}
          className="shrink-0 pointer-coarse:min-h-11 rounded-md border border-input px-2.5 py-1 text-[13px] font-semibold text-fg transition-colors hover:bg-bg-elev sm:px-3"
        >
          {t.nav.switchTo}
        </button>
      </div>
    </div>
  );
}
