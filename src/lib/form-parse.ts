/**
 * Reading numbers off a form.
 *
 * `FormData` hands back strings (or a `File`), and an empty box is an empty
 * string, not a missing field. Each helper says what it makes of blank and of
 * rubbish, so the two do not drift apart one file at a time.
 */

/** A whole number, or `null` for a blank box or anything else. May be negative. */
export function parseOptionalInt(value: FormDataEntryValue | null): number | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) ? parsed : null;
}

/** A score, goal or assist count: zero or more, whole, or `null`. */
export function parseScore(value: FormDataEntryValue | null): number | null {
  const parsed = parseOptionalInt(value);
  return parsed !== null && parsed >= 0 ? parsed : null;
}
