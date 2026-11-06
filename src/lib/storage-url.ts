/**
 * Is this URL an object in this project's public `media` bucket?
 *
 * Manager-supplied image URLs are rendered on public pages, so they may only
 * point at our own Storage: https, the project's host, the public media path,
 * no query string or fragment, and no path traversal (plain or encoded).
 */
const MEDIA_PATH = "/storage/v1/object/public/media/";

export function isOwnStorageUrl(
  value: string,
  base: string | undefined,
): boolean {
  if (!base || !value) return false;
  // `new URL` quietly resolves "\\" and ".." away; refuse them as written.
  if (value.includes("\\") || /(^|[/])\.\.?([/]|$)/.test(value.split("://")[1] ?? ""))
    return false;
  let origin: string;
  let url: URL;
  try {
    const b = new URL(base);
    if (b.protocol !== "https:") return false;
    origin = b.origin;
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.origin !== origin || url.protocol !== "https:") return false;
  if (url.username || url.password || url.search || url.hash) return false;
  if (!url.pathname.startsWith(MEDIA_PATH)) return false;
  const rest = url.pathname.slice(MEDIA_PATH.length);
  if (!rest) return false;
  let decoded: string;
  try {
    decoded = decodeURIComponent(rest);
  } catch {
    return false;
  }
  if (decoded.includes("\\")) return false;
  return !decoded.split("/").some((s) => s === ".." || s === ".");
}
