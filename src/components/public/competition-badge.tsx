import Image from "next/image";
import Link from "next/link";
import { COMPETITION_META } from "@/lib/competitions";
import type { Database } from "@/lib/database.types";
import { cn } from "@/lib/utils";

type Code = Database["public"]["Enums"]["competition_code"];

/** Small competition chip: logo (18px) and code, tinted with the competition accent. */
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
        "inline-flex items-center rounded-full border py-0.5 pr-2 pl-1 font-display text-small font-bold",
        className,
      )}
    >
      {/* Decorative: the code beside it names the competition. Fixed size, so no shift. */}
      <Image
        src={meta.logo}
        alt=""
        width={18}
        height={18}
        className="mr-1 size-[18px] shrink-0 object-contain"
      />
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
