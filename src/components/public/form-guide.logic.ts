import type { Outcome } from "@/lib/competitions";

const WORD: Record<Outcome, string> = { W: "won", D: "drew", L: "lost" };

/** What a screen reader hears for a form strip: words, oldest first, the last one marked. */
export function formLabel(results: Outcome[]): string {
  if (results.length === 0) return "No form yet";
  return `Form, oldest to latest: ${results.map((r) => WORD[r]).join(", ")} (latest)`;
}
