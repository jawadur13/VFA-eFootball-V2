import Link from "next/link";
import { COMPETITION_META } from "@/lib/competitions";
import type { Database } from "@/lib/database.types";
import { cn } from "@/lib/utils";

type Code = Database["public"]["Enums"]["competition_code"];

/** Small competition chip (code) tinted with the competition accent. */
export function CompetitionBadge({
  code,
  slug,
  className,
}: {
  code: Code;
  slug?: string;
  className?: string;
}) {
  const meta = COMPETITION_META[code];
  const chip = (
    <span
      style={{ color: meta.accentVar, borderColor: meta.accentVar }}
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 font-display text-small font-bold",
        className,
      )}
    >
      {code}
    </span>
  );
  if (slug) {
    return (
      <Link href={`/competitions/${slug}`} className="hover:opacity-80">
        {chip}
      </Link>
    );
  }
  return chip;
}
