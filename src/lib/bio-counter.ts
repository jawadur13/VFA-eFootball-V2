import { BIO_MAX } from "./limits";

/**
 * The live "n / N" under a bio box (spec M12): what to print, and whether the
 * text has gone past the limit and the counter should turn red.
 */
export function bioCounter(text: string, max: number = BIO_MAX): { label: string; over: boolean } {
  const n = text.length;
  return { label: `${n} / ${max}`, over: n > max };
}
