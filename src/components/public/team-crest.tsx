import Image from "next/image";
import { teamInitials } from "@/lib/competitions";
import { cn } from "@/lib/utils";

/**
 * Team crest with an initials fallback when no logo_url is set.
 * Reserves a fixed square so images never cause layout shift.
 */
export function TeamCrest({
  name,
  logoUrl,
  size = 28,
  className,
}: {
  name: string;
  logoUrl?: string | null;
  size?: number;
  className?: string;
}) {
  if (logoUrl) {
    return (
      <Image
        src={logoUrl}
        alt={`${name} crest`}
        width={size}
        height={size}
        className={cn("rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-bg-hover font-semibold text-fg-body",
        className,
      )}
    >
      {teamInitials(name)}
    </span>
  );
}
