import { ClubBadgeImage } from "./club-badge-image";
import { ClubShield } from "./club-shield";

/** The badge sizes the design uses: inline, row, card, header, hero. */
export type ClubBadgeSize = 20 | 28 | 40 | 64 | 96;

type BadgeProps = {
  name: string;
  logoUrl?: string | null;
  className?: string;
};

/**
 * A club's crest, or a shield with its initials when there is no logo or the
 * logo fails to load. Always a fixed square, so it never causes layout shift.
 */
export function ClubBadge({ size = 28, ...props }: BadgeProps & { size?: ClubBadgeSize }) {
  return <Badge size={size} {...props} />;
}

/**
 * The older name, kept so existing callers compile unchanged. Accepts any pixel
 * size; new code should use ClubBadge and one of its sizes.
 */
export function TeamCrest({ size = 28, ...props }: BadgeProps & { size?: number }) {
  return <Badge size={size} {...props} />;
}

function Badge({ name, logoUrl, size, className }: BadgeProps & { size: number }) {
  if (logoUrl) return <ClubBadgeImage name={name} src={logoUrl} size={size} className={className} />;
  return <ClubShield name={name} size={size} className={className} />;
}
