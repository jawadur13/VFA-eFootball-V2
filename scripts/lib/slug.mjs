/**
 * The same slug rule the app uses, for scripts.
 *
 * `src/lib/utils.ts` is TypeScript and imported by the app; a plain script
 * cannot load it without a build step, so the rule is repeated here. It is
 * four lines, and the alternative — a script that slugs differently from the
 * admin panel — would produce two clubs whose URLs disagree.
 */
export function slugify(input) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
