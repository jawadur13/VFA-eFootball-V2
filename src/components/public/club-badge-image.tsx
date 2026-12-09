"use client";
import Image from "next/image";
import { useCallback, useContext, useEffect, useState } from "react";
import { crestSource, crestWatch, imageFailed } from "./club-badge.logic";
import { CrestThumbs } from "./crest-thumbs";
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
 *
 * A small badge loads the crest's small copy when the page has one
 * (`CrestThumbs`); if the copy fails, the original is tried before the shield.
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
  const thumbs = useContext(CrestThumbs);
  const [thumbFailed, setThumbFailed] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);

  // The file this badge loads: the small copy, or the original once the copy failed.
  const url = crestSource(src, size, thumbs, thumbFailed === src);
  const fail = useCallback(() => {
    if (url !== src) setThumbFailed(src);
    else setFailedSrc(src);
  }, [url, src]);

  const check = useCallback(
    (node: HTMLImageElement | null) => {
      setImg(node);
      if (!node) return;
      if (imageFailed(node, url)) fail();
      else if (node.complete) setLoadedSrc(url);
    },
    [url, fail],
  );

  const settled = failedSrc === src || loadedSrc === url;
  useEffect(() => {
    if (settled || !img) return;
    const watch = crestWatch(fail);
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      watch.seen();
    });
    observer.observe(img);
    return () => {
      observer.disconnect();
      watch.stop();
    };
  }, [img, settled, fail]);

  if (failedSrc === src) return <ClubShield name={name} size={size} className={className} />;
  return (
    <Image
      ref={check}
      src={url}
      alt={`${name} crest`}
      width={size}
      height={size}
      onLoad={() => setLoadedSrc(url)}
      onError={fail}
      style={{ width: size, height: size }}
      // A soft radius so opaque square crests read as tiles, not hard squares.
      className={`shrink-0 rounded-[22%] object-contain ${className ?? ""}`}
    />
  );
}
