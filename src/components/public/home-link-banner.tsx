import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";

/** The home page's way in to one page of the season, in its competition's colour. */
export function HomeLinkBanner({
  href,
  accent,
  icon: Icon,
  title,
  text,
  cta,
}: {
  href: string;
  /** The competition's colour, as a CSS value. */
  accent: string;
  icon: LucideIcon;
  title: string;
  text: string;
  cta: string;
}) {
  return (
    <Link
      href={href}
      style={{ ["--comp" as string]: accent }}
      className="group comp-wash flex items-start gap-4 rounded-xl bg-bg-elev p-5 shadow-e1 transition-colors hover:bg-bg-hover"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-(--comp)/15 text-(--comp)">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-subtitle font-display text-fg">{title}</span>
        <span className="text-small text-fg-muted">{text}</span>
        <span className="mt-1 flex items-center gap-1 text-body font-medium text-accent-blue">
          {cta}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}
