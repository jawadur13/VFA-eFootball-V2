/**
 * The heading level for a rule at a given depth.
 *
 * The page owns the one h1, so the top-level parts are h2, their rules h3, and
 * anything deeper h4 — a rulebook can nest further than HTML has headings, and
 * a stepped-down h4 is better than an h6 nobody can tell apart.
 */
export function ruleHeadingLevel(depth: number): 2 | 3 | 4 {
  if (depth <= 0) return 2;
  if (depth === 1) return 3;
  return 4;
}

/** What the contents list calls a part: its heading, or the start of its text. */
export function contentsLabel(node: { heading: string | null; body: string }): string {
  const heading = node.heading?.trim();
  if (heading) return heading;
  const body = node.body.trim().slice(0, 40);
  return body || "Section";
}
