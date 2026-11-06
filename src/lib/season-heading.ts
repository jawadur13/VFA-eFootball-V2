/**
 * Which element the archive layout's season name should be.
 *
 * The competition page renders its own h1 (via EntityHeader), so there the
 * season name steps down to a paragraph; everywhere else it is the page's h1.
 * `segments` are the active segments below the layout, e.g. ["competitions", "dm"].
 */
export function seasonHeadingTag(segments: readonly string[]): "h1" | "p" {
  return segments[0] === "competitions" && segments.length > 1 ? "p" : "h1";
}
