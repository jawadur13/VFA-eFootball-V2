/**
 * Cache Components rejects an empty generateStaticParams (the build cannot
 * validate a route it has no sample for), and an empty list is normal: a new
 * season has no played matches, a fresh install has no news. So an empty list
 * becomes one placeholder, and the page calls notFound() for it before reading
 * anything. The value has underscores, so it can never equal a slug (lowercase,
 * digits, hyphens) or a uuid.
 */
export const NO_PARAM = "__none__";

export function atLeastOne<K extends string>(
  params: Record<K, string>[],
  key: K,
): Record<K, string>[] {
  return params.length > 0 ? params : [{ [key]: NO_PARAM } as Record<K, string>];
}

export function isNoParam(value: string): boolean {
  return value === NO_PARAM;
}
