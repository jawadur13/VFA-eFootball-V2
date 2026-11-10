import { teamInitials } from "@/lib/competitions";
import { badgeFontSize, SHIELD_PATH } from "./club-badge.logic";

/**
 * The fallback crest: a shield with the club's initials. A shield, not a
 * circle, so a club without a logo still reads as a club rather than a person.
 * Filled and stroked from tokens, so it sits on any surface.
 */
export function ClubShield({
  name,
  size,
  className,
  label,
}: {
  name: string;
  size: number;
  className?: string;
  /** Announced name; omitted, the badge is decorative (the name is beside it). */
  label?: string;
}) {
  const box = { width: size, height: size };
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={box}
      className={`relative inline-flex shrink-0 items-center justify-center ${className ?? ""}`}
    >
      <svg viewBox="0 0 24 28" width={size} height={size} aria-hidden className="absolute inset-0">
        <path d={SHIELD_PATH} className="fill-bg-raised stroke-border" strokeWidth={1.25} />
      </svg>
      {/* The shield's visual centre is above its box's, so the letters sit a touch high. */}
      <span
        className="relative font-display font-semibold leading-none text-fg"
        style={{ fontSize: badgeFontSize(size), marginBottom: Math.round(size * 0.08) }}
      >
        {teamInitials(name)}
      </span>
    </span>
  );
}
