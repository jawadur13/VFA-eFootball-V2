"use client";

import { Languages } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/use-lang";
import { tr } from "@/lib/labels-i18n";

/**
 * The English / Bangla switch for the whole site (Task 7C). It shows the
 * language you would switch TO, in that language ("বাংলা" while the site is
 * English, "English" while it is Bangla), as the auction's own toggle does.
 * `aria-label` says what it does, in the current language.
 *
 * `row`: a full-width list row for the More screen. `inline`: a compact
 * button for the website header and footer. Both are 44px on coarse pointers.
 */
export function LanguageToggle({
  variant = "inline",
  className,
}: {
  variant?: "row" | "inline";
  className?: string;
}) {
  const [lang, toggle] = useLang();
  const target = tr("বাংলা", lang); // "বাংলা" in English, "English" in Bangla
  const label = lang === "en" ? "Switch to Bangla (বাংলা)" : tr("Switch to English", lang);
  // A Bangla label is read in Bangla; "English" is Latin, so it carries no lang.
  const targetLang = lang === "en" ? "bn" : undefined;
  /*
    On an English page this one word was the only Bangla text, and it made every
    page download the Bangla web font (39 KB). The phone's own Bangla font draws
    it instead (docs/18, speed phase 5).
  */
  const targetFont = lang === "en" ? "[font-family:system-ui,sans-serif]" : undefined;

  if (variant === "row") {
    return (
      <button
        type="button"
        onClick={toggle}
        // Starts with the visible text ("Language" … the target), so the name contains it.
        aria-label={lang === "en" ? "Language: switch to Bangla (বাংলা)" : `${tr("Language", lang)}: ${label}`}
        className={cn(
          "flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left text-body text-fg transition-colors hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
          className,
        )}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-bg-raised text-fg-muted">
          <Languages className="size-[18px]" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 truncate" lang={lang === "bn" ? "bn" : undefined}>
          {tr("Language", lang)}
        </span>
        <span className={cn("shrink-0 text-fg-muted", targetFont)} lang={targetLang}>
          {target}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-md border border-input px-3 text-body text-fg-body transition-colors hover:bg-bg-elev focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11",
        className,
      )}
    >
      <Languages className="size-4 shrink-0" aria-hidden="true" />
      <span className={targetFont} lang={targetLang}>
        {target}
      </span>
    </button>
  );
}
