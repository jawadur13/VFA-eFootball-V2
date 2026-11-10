import { RemoteImage } from "@/components/public/remote-image";
import { cn } from "@/lib/utils";
import { initialsOf } from "./player-avatar.logic";

/**
 * A player's face, or their initials when there is no photo, with the shirt
 * number as a small "#n" chip on the corner. A fixed square, so it never moves
 * the layout. Decorative: the name is always written beside it.
 */
export function PlayerAvatar({
  name,
  photoUrl,
  jerseyNo,
  size = 44,
  className,
}: {
  name: string;
  photoUrl: string | null;
  jerseyNo?: number | null;
  size?: number;
  className?: string;
}) {
  return (
    <span
      style={{ width: size, height: size }}
      className={cn("relative inline-flex shrink-0", className)}
    >
      {photoUrl ? (
        <RemoteImage
          src={photoUrl}
          alt=""
          width={size}
          height={size}
          className="size-full rounded-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "flex size-full items-center justify-center rounded-full bg-bg-raised font-display text-fg-body",
            size >= 72 ? "text-stat" : "text-body",
          )}
        >
          {initialsOf(name)}
        </span>
      )}
      {jerseyNo != null ? (
        <span className="absolute -right-1.5 -bottom-1 rounded-full bg-bg px-1.5 text-small leading-5 font-medium text-fg tabular-nums ring-2 ring-bg-elev">
          #{jerseyNo}
        </span>
      ) : null}
    </span>
  );
}
