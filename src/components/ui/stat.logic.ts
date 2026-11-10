export type StatTone = "default" | "gold" | "success" | "warning" | "danger";

const TONE: Record<StatTone, string> = {
  default: "text-fg",
  gold: "text-gold",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

/*
 * Whole static strings, not cn(): tailwind-merge does not know the custom
 * text-stat size and would drop it when a text colour follows.
 */
export function statValueClass(tone: StatTone = "default"): string {
  return `font-display text-stat tabular-nums ${TONE[tone]}`;
}

/** Gold is for honours; a leader is only a leader, so the first value is just brighter. */
export function leaderValueClass(rank: number): string {
  return `font-display text-rank tabular-nums ${rank === 1 ? "text-fg" : "text-fg-body"}`;
}
