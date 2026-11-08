"use client";
import Image from "next/image";
import { useCallback, useState } from "react";
import { imageFailed } from "./club-badge.logic";
import { ClubShield } from "./club-shield";

/**
 * A crest image that falls back to the shield when it cannot load (HR2: some
 * old crests are dead links). The fixed box and object-contain mean neither the
 * image nor the swap moves anything around it.
 *
 * The ref check covers a crest that failed before hydration, when no onError
 * listener was attached yet.
 */
export function ClubBadgeImage({
  name,
  src,
  size,
  className,
}: {
  name: string;
  src: string;
  size: number;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const check = useCallback(
    (img: HTMLImageElement | null) => {
      if (img && imageFailed(img, src)) setFailedSrc(src);
    },
    [src],
  );

  if (failedSrc === src) return <ClubShield name={name} size={size} className={className} />;
  return (
    <Image
      ref={check}
      src={src}
      alt={`${name} crest`}
      width={size}
      height={size}
      onError={() => setFailedSrc(src)}
      style={{ width: size, height: size }}
      // A soft radius so opaque square crests read as tiles, not hard squares.
      className={`shrink-0 rounded-[22%] object-contain ${className ?? ""}`}
    />
  );
}
