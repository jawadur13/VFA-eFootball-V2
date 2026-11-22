"use client";

import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/use-lang";
import { tr } from "@/lib/labels-i18n";
import { useTheme } from "@/lib/use-theme";

/**
 * Dark / light for this device (src/lib/theme.ts). Like the language switch
 * it shows what you would switch TO: a sun and "Light" while the page is dark,
 * a moon and "Dark" while it is light.
 *
 * `row`: a full-width list row for the More screen. `inline`: a compact button
 * for headers and the auction screen; `iconOnly` drops the word where space is
 * tight (the name stays in aria-label). 44px on coarse pointers.
 */
export function ThemeToggle({
  variant = "inline",
  iconOnly = false,
  className,
}: {
  variant?: "row" | "inline";
  iconOnly?: boolean;
  className?: string;
}) {
  const [theme, toggle] = useTheme();
  const [lang] = useLang();
  const toLight = theme === "dark";
  const Icon = toLight ? Sun : Moon;
  const target = tr(toLight ? "Light" : "Dark", lang);
  const label = tr(toLight ? "Switch to light mode" : "Switch to dark mode", lang);
  const bn = lang === "bn" ? "bn" : undefined;

  if (variant === "row") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={`${tr("Theme", lang)}: ${label}`}
        className={cn(
          "flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left text-body text-fg transition-colors hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
          className,
        )}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-bg-raised text-fg-muted">
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 truncate" lang={bn}>
          {tr("Theme", lang)}
        </span>
        <span className="shrink-0 text-fg-muted" lang={bn}>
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
      title={label}
      className={cn(
        "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-input px-3 text-body text-fg-body transition-colors hover:bg-bg-elev focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11",
        iconOnly && "min-w-9 px-0 pointer-coarse:min-w-11",
        className,
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {iconOnly ? null : <span lang={bn}>{target}</span>}
    </button>
  );
}
