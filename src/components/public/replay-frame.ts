/** What a replay needs to know about one step; what the step shows is up to its stage. */
export type ReplayFrame = {
  /** How long the frame holds at 1× before the next one. */
  durationMs: number;
  caption: string;
  detail: string | null;
  /** A labelled point on the timeline, with a club's crest when it is about one club. */
  marker: { label: string; club: string | null } | null;
};
