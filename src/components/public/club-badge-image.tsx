"use client";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { CREST_TIMEOUT_MS, imageFailed } from "./club-badge.logic";
import { ClubShield } from "./club-shield";

/**
 * A crest image that falls back to the shield when it cannot load (HR2: some
 * old crests are dead links) or has not loaded within a few seconds of being
 * on screen. The fixed box and object-contain mean neither the image nor the
 * swap moves anything around it.
 *
 * The ref check covers a crest that failed before hydration, when no onError
 * listener was attached yet. The timeout only starts once the crest scrolls
 * into view: a lazy image that is far down the page has not been asked for yet,
 * and is not slow.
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
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);

  const check = useCallback(
    (node: HTMLImageElement | null) => {
      setImg(node);
      if (!node) return;
      if (imageFailed(node, src)) setFailedSrc(src);
      else if (node.complete) setLoadedSrc(src);
    },
    [src],
  );

  const settled = failedSrc === src || loadedSrc === src;
  useEffect(() => {
    if (settled || !img) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      timer = setTimeout(() => setFailedSrc(src), CREST_TIMEOUT_MS);
    });
    observer.observe(img);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [img, settled, src]);

  if (failedSrc === src) return <ClubShield name={name} size={size} className={className} />;
  return (
    <Image
      ref={check}
      src={src}
      alt={`${name} crest`}
      width={size}
      height={size}
      onLoad={() => setLoadedSrc(src)}
      onError={() => setFailedSrc(src)}
      style={{ width: size, height: size }}
      // A soft radius so opaque square crests read as tiles, not hard squares.
      className={`shrink-0 rounded-[22%] object-contain ${className ?? ""}`}
    />
  );
}
