/** Longest bio a manager can save, for a club or for themselves. */
export const BIO_MAX = 1000;

/**
 * The plain-sentence error for a bio over the limit, or null when it fits.
 * Used both to flag an already-saved bio and to refuse a save (dashboard and
 * admin forms).
 */
export function bioOverLimitMessage(bio: string | null | undefined): string | null {
  const n = bio?.length ?? 0;
  return n > BIO_MAX
    ? `This bio is ${n} characters, over the ${BIO_MAX} limit. Shorten it before saving.`
    : null;
}
