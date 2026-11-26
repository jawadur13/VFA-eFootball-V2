"use client";

import { offSeasonLine, seasonName, tr, trLabel } from "@/lib/labels-i18n";
import { useLang } from "@/lib/use-lang";

/**
 * A label in the visitor's language. Server components use it for any string
 * in `lib/labels-i18n.ts`: the server HTML and the first client render are
 * English (so hydration matches), and after mounting it switches to the
 * remembered choice. Bangla text carries `lang="bn"` so the Bangla font and
 * its 14px floor apply (globals.css); English, and any string the dictionary
 * has no Bangla for (a club name, an article title), is plain text, no wrapper.
 */
export function Tr({ en, vars }: { en: string; vars?: Record<string, string> }) {
  const [lang] = useLang();
  const { text, bn } = trLabel(en, lang, vars);
  return bn ? <span lang="bn">{text}</span> : <>{text}</>;
}

/**
 * A `<nav>` whose accessible name follows the language, for server components
 * that cannot call `useTr()` themselves (the footer).
 */
export function TrNav({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const t = useTr();
  return (
    <nav aria-label={t(label)} className={className}>
      {children}
    </nav>
  );
}

/** The text only, for attributes (`aria-label`, `placeholder`). Client components. */
export function useTr(): (en: string, vars?: Record<string, string>) => string {
  const [lang] = useLang();
  return (en, vars) => tr(en, lang, vars);
}

/**
 * A label that names a season. English is `plain`, exactly as the page wrote it
 * ("S09 auction", "Season 08 archive"); Bangla fills `pattern`'s `{season}`
 * with the season in Bangla digits ("সিজন ০৯").
 */
export function SeasonTr({ plain, pattern, n }: { plain: string; pattern: string; n: number }) {
  const [lang] = useLang();
  return lang === "bn" ? (
    <span lang="bn">{tr(pattern, "bn", { season: seasonName(n, "bn") })}</span>
  ) : (
    <>{plain}</>
  );
}

/** The off-season line ("Season 08 has finished · Season 09 starts after the transfer window"). */
export function OffSeasonLine({ finished, next }: { finished: number | null; next: number | null }) {
  const [lang] = useLang();
  const text = offSeasonLine(finished, next, lang);
  return lang === "bn" ? <span lang="bn">{text}</span> : <>{text}</>;
}
