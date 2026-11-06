/** Longest bio a manager can save, for a club or for themselves. */
export const BIO_MAX = 1000;

/** Shown when a manager's saved bio is already over the limit. */
export function bioOverLimitMessage(bio: string | null | undefined): string | null {
  const n = bio?.length ?? 0;
  return n > BIO_MAX
    ? `This bio is ${n} characters, over the ${BIO_MAX} limit. Shorten it before saving.`
    : null;
}
