import "server-only";

/**
 * A rotating set of API keys.
 *
 * Today it holds one, and every method is a no-op that returns it. It is
 * written anyway because the alternative is discovering on the day the quota
 * runs out that adding a second key means changing the calling code — and
 * because rotation logic written under that pressure is rotation logic with a
 * bug in it.
 *
 * **Worth knowing before adding keys**: Google applies free-tier limits *per
 * project*, not per key. Five keys from one account share one quota and buy
 * nothing. It only does anything with five separate Google accounts, which is
 * its own kind of trouble — a flagged account's key stops working silently, and
 * nothing tells you which one died.
 *
 * The cooldown is what makes rotation worth having at all: a key that has just
 * returned 429 is left alone for as long as Google asked, so a burst moves onto
 * the next key rather than hammering the exhausted one.
 */
export class KeyRing {
  private readonly keys: string[];
  private next = 0;
  /** key → the moment it may be used again. */
  private readonly cooling = new Map<string, number>();

  constructor(keys: string[]) {
    this.keys = keys.filter((k) => k.trim().length > 0);
  }

  get size(): number {
    return this.keys.length;
  }

  /**
   * The next key usable *for this model*, or null when none is.
   *
   * Round-robin from wherever the last call left off, skipping any key still
   * cooling. One pass — if none is available the caller is meant to fail rather
   * than wait, because a visitor watching an empty panel is not helped by a
   * request that eventually succeeds.
   *
   * `model` is part of the question because Gemini's quotas are per model. A
   * key exhausted on flash-lite may be perfectly good on the next model in the
   * list, and treating it as spent everywhere throws away the fallback exactly
   * when it is needed. Omit it and the key is asked about on its own, which is
   * what a caller with one model wants.
   */
  take(model?: string, now = Date.now()): string | null {
    for (let i = 0; i < this.keys.length; i++) {
      const key = this.keys[(this.next + i) % this.keys.length];
      const until = this.cooling.get(model === undefined ? key : `${model}\u0000${key}`);
      if (until !== undefined && until > now) continue;
      this.next = (this.next + i + 1) % this.keys.length;
      return key;
    }
    return null;
  }

  /**
   * Rate limited. Rest it for as long as asked, and move the ring on.
   *
   * The name passed in is whatever the caller keys its cooldowns by — a bare
   * key, or a model and key together. This class does not care which; it only
   * has to agree with `take`.
   */
  cool(key: string, ms = 60_000, now = Date.now()): void {
    this.cooling.set(key, now + ms);
  }
}

/**
 * Built once per server instance, so the cooldowns actually persist between
 * requests — a ring rebuilt per call would forget that a key was exhausted and
 * walk straight back into the same 429.
 */
let ring: KeyRing | null = null;

export function keyRing(): KeyRing {
  if (!ring) {
    ring = new KeyRing((process.env.GEMINI_API_KEYS ?? "").split(","));
  }
  return ring;
}
