import { RemoteImage } from "@/components/public/remote-image";
import { cn } from "@/lib/utils";
import { initialsOf } from "./player-avatar.logic";

/**
 * A player's face, or their initials when there is no photo, with the shirt
 * number as a chip on the corner. A fixed square, so it never moves the layout.
 * Decorative: the name is always written beside it.
 *
 * In a list the avatar is small enough for the chip to hide half the face, so
 * there it is shorter, drops the "#" and sits mostly outside the circle.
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
  const large = size >= 72;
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
            large ? "text-stat" : "text-body",
          )}
        >
          {initialsOf(name)}
        </span>
      )}
      {jerseyNo != null ? (
        <span
          className={cn(
            "absolute rounded-full bg-bg text-small font-medium text-fg tabular-nums ring-2 ring-bg-elev",
            large ? "-right-1.5 -bottom-1 px-1.5 leading-5" : "-right-2 -bottom-1.5 px-1 leading-4",
          )}
        >
          <span className={large ? undefined : "sr-only"}>#</span>
          {jerseyNo}
        </span>
      ) : null}
    </span>
  );
}
