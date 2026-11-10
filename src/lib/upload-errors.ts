/**
 * Storage speaks in policy and HTTP terms; this says what an upload failure
 * means for the person looking at the screen (spec M13). The raw message is
 * never shown — it names buckets, policies and status codes.
 *
 * Status codes match only as whole numbers, so an id or a size that happens
 * to contain 403 is not read as a refusal.
 */
export function friendlyUploadError(raw: string | null | undefined): string {
  const message = (raw ?? "").toLowerCase();

  if (/row-level security|not authorized|unauthorized|permission|\b403\b/.test(message)) {
    return "You do not have permission to upload here.";
  }
  if (/too large|maximum allowed size|\b413\b/.test(message)) {
    return "That image is too big — the limit is 2 MB.";
  }
  if (/mime|content type|invalid.*type|unsupported/.test(message)) {
    return "Images only — PNG, JPEG, WebP or AVIF.";
  }
  if (/failed to fetch|network|timeout|timed out|load failed/.test(message)) {
    return "Couldn't reach the server. Check your connection and try again.";
  }
  if (/already exists|duplicate|\b409\b/.test(message)) {
    return "That upload clashed with another. Try again.";
  }
  return "The upload didn't go through. Try again.";
}
