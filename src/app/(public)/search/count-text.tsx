"use client";

import { bnDigits, trLabel } from "@/lib/labels-i18n";
import { useLang } from "@/lib/use-lang";

/**
 * A dictionary string with a number in it (`{n}`), the number in Bangla digits
 * when the page is in Bangla. `one` is the English for exactly one.
 */
export function CountText({
  en,
  one,
  n,
  vars,
}: {
  en: string;
  one?: string;
  n: number;
  vars?: Record<string, string>;
}) {
  const [lang] = useLang();
  const key = n === 1 && one ? one : en;
  const { text, bn } = trLabel(key, lang, {
    ...vars,
    n: lang === "bn" ? bnDigits(String(n)) : String(n),
  });
  return bn ? <span lang="bn">{text}</span> : <>{text}</>;
}
