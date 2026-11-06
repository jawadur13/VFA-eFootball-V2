const WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen",
  "eighteen", "nineteen", "twenty",
];

/** A count in words up to twenty; digits beyond that, where words get silly. */
export function toWords(count: number): string {
  return Number.isInteger(count) && count >= 0 && count < WORDS.length
    ? WORDS[count]
    : String(count);
}

/**
 * The line under the assistant's name. Derived from the seasons on record, so
 * it stays true after the next one ends (audit CHAT-5: "Eight seasons" was
 * written by hand and went stale).
 */
export function seasonsSubtitle(count: number | null | undefined): string {
  if (!count || !Number.isInteger(count) || count < 1) return "Every season of it, off by heart.";
  const words = toWords(count);
  const head = words.charAt(0).toUpperCase() + words.slice(1);
  return `${head} ${count === 1 ? "season" : "seasons"} of it, off by heart.`;
}
