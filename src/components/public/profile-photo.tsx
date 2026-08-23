import { RemoteImage } from "@/components/public/remote-image";
import { cn } from "@/lib/utils";

/**
 * A player's or manager's photo, or what stands in for one.
 *
 * Both profile pages wrote this out themselves, and both fell back to a
 * bordered circle — an outline around something already a step lighter than
 * the surface under it. The step alone is enough.
 */
export function ProfilePhoto({
  src,
  fallback,
  size = 80,
  className,
}: {
  src: string | null;
  /** Shown when there is no photo — a shirt number, or an initial. */
  fallback: React.ReactNode;
  size?: number;
  className?: string;
}) {
  if (src) {
    return (
      <RemoteImage
        src={src}
        alt=""
        width={size}
        height={size}
        className={cn("shrink-0 rounded-full object-cover", className)}
      />
    );
  }

  return (
    <span
      style={{ width: size, height: size }}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-bg-raised text-stat font-display text-fg-body",
        className,
      )}
    >
      {fallback}
    </span>
  );
}
