/* eslint-disable @next/next/no-img-element -- this file is the fallback */
import Image from "next/image";

/**
 * An image whose address an admin chose.
 *
 * `next/image` throws outright on a host that is not in `remotePatterns`, which
 * would turn "someone pasted a link to an image on another site" into a 500.
 * Uploads land in Supabase Storage and are optimised; anything else falls back
 * to a plain tag rather than taking the page down.
 *
 * This is the only place in the app that renders a bare `<img>`, so the
 * exception lives here instead of being scattered across five files.
 */

function isOptimizable(src: string): boolean {
  if (src.startsWith("/")) return true;
  try {
    const url = new URL(src);
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".supabase.co") &&
      url.pathname.startsWith("/storage/v1/object/public/")
    );
  } catch {
    return false;
  }
}

export function RemoteImage({
  src,
  alt,
  width,
  height,
  className,
  sizes,
  priority,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  if (isOptimizable(src)) {
    return (
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        sizes={sizes}
        priority={priority}
        className={className}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={className}
    />
  );
}
