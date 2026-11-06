import "server-only";

import { createHash, createHmac, randomBytes } from "node:crypto";

/**
 * What the chat log is allowed to keep about a visitor (audit SEC-11, SEC-12).
 *
 * Hashing happens here, not in the database: the raw address never reaches a
 * query, so it cannot end up in a statement log either.
 */

/** The database enforces the same number (migration 0046). */
export const USER_AGENT_MAX = 120;

let fallbackSalt: string | null = null;

/**
 * `CHAT_IP_SALT` when set. Otherwise derived from `SUPABASE_SECRET_KEY`, the
 * server-only secret every instance already shares, so one visitor hashes the
 * same on every instance. With neither (a laptop), a random per-process salt.
 */
function ipSalt(): string {
  const configured = process.env.CHAT_IP_SALT;
  if (configured && configured.length > 0) return configured;
  const service = process.env.SUPABASE_SECRET_KEY;
  if (service && service.length > 0) {
    return createHmac("sha256", service).update("vfa-chat-ip").digest("hex");
  }
  fallbackSalt ??= randomBytes(32).toString("hex");
  return fallbackSalt;
}

/** Salted SHA-256, hex. Null when there is no address to hash. */
export function hashAddress(ip: string | null | undefined, salt: string = ipSalt()): string | null {
  if (!ip) return null;
  return createHash("sha256").update(salt).update("\n").update(ip).digest("hex");
}

export function truncateUserAgent(userAgent: string | null | undefined): string | null {
  if (!userAgent) return null;
  return userAgent.slice(0, USER_AGENT_MAX);
}

/**
 * Strip anything that looks like an API key from text about to be stored or
 * thrown: a `key=` query value, and Google's `AIza…` key shape on its own.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/([?&]key=)[^&\s"'<>]+/gi, "$1[redacted]")
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[redacted]");
}
