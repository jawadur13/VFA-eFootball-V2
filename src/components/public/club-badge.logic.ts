/**
 * Initials size inside the shield: about a third of the badge, so two letters
 * fit between the shield's shoulders, with an 8px floor for the tiny inline
 * badges (18–22px) used in tables and brackets.
 */
export function badgeFontSize(size: number): number {
  return Math.max(8, Math.round(size * 0.34));
}

/** The largest badge the 192 px crest copy covers on a 2× screen. */
export const THUMB_MAX_SIZE = 96;

/**
 * Which file a badge loads: the crest's small copy (`logo_thumb_url`, about
 * 10 KB) when it has one and the badge is small enough, else the original
 * (up to 211 KB). After the copy fails to load, the original.
 */
export function crestSource(
  src: string,
  size: number,
  thumbs: Readonly<Record<string, string>>,
  thumbFailed: boolean,
): string {
  const thumb = thumbs[src];
  return thumb && size <= THUMB_MAX_SIZE && !thumbFailed ? thumb : src;
}

/** How long a crest on screen may take to load before the shield replaces it. */
export const CREST_TIMEOUT_MS = 4000;

/**
 * The crest timeout as a small state machine: `seen()` (the crest scrolled into
 * view) starts the clock once, `stop()` (it loaded, failed or unmounted)
 * cancels it, and `onTimeout` fires only if neither happened in time.
 */
export function crestWatch(onTimeout: () => void, ms = CREST_TIMEOUT_MS) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    seen() {
      if (timer === undefined) timer = setTimeout(onTimeout, ms);
    },
    stop() {
      clearTimeout(timer);
    },
  };
}

/**
 * True for an <img> that has finished and has no pixels — a broken URL. Used on
 * hydration as well as in onError, because a crest can fail before React
 * attaches its listener.
 */
export function imageFailed(img: { complete: boolean; naturalWidth: number }, src = ""): boolean {
  // An SVG without width/height attributes can report naturalWidth 0 after a
  // good load, so for SVGs only onError counts as a failure.
  if (isSvgSrc(src)) return false;
  return img.complete && img.naturalWidth === 0;
}

/** True for an .svg address, ignoring any query string or fragment. */
export function isSvgSrc(src: string): boolean {
  return /\.svg$/i.test(src.split(/[?#]/)[0]);
}

/**
 * The shield outline in a 24×28 box: flat top with rounded shoulders, sides
 * running straight to two-thirds, then curving to a point. Drawn inset by the
 * stroke so the border is never clipped.
 */
export const SHIELD_PATH =
  "M3 1.5h18a1.5 1.5 0 0 1 1.5 1.5v10.5c0 6.2-4.6 10.9-10.5 13-5.9-2.1-10.5-6.8-10.5-13V3A1.5 1.5 0 0 1 3 1.5Z";
