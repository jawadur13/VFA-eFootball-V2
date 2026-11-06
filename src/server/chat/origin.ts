import "server-only";

import { SITE_URL } from "@/lib/site-url";

/**
 * Who may ask the assistant: the site's own pages (audit SEC-4d).
 *
 * A browser always sends `Origin` on a cross-site POST, and every current one
 * sends it on a same-origin POST too, so a page elsewhere that tries to use
 * this endpoint as a free model is refused before anything is counted, logged
 * or paid for. A script can of course send any `Origin` it likes; the shared
 * rate limit and the daily cap are what stop that. This stops the cheap case of
 * somebody embedding the assistant in their own site on our quota.
 */

export type OriginConfig = {
  siteUrl: string;
  /** `VERCEL_URL`/`VERCEL_BRANCH_URL`: the deployment's own address, host only. */
  vercelUrl?: string | null;
  vercelBranchUrl?: string | null;
  development: boolean;
};

export type AllowedOrigins = { exact: Set<string>; localhost: boolean };

function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

export function allowedOrigins(config: OriginConfig): AllowedOrigins {
  const exact = new Set<string>();
  const site = originOf(config.siteUrl);
  if (site) exact.add(site);
  for (const host of [config.vercelUrl, config.vercelBranchUrl]) {
    const deployment = host ? originOf(`https://${host}`) : null;
    if (deployment) exact.add(deployment);
  }
  return { exact, localhost: config.development };
}

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function originAllowed(origin: string | null, allowed: AllowedOrigins): boolean {
  if (!origin || origin === "null") return false;
  const parsed = originOf(origin);
  if (!parsed || parsed !== origin.replace(/\/$/, "")) return false;
  if (allowed.exact.has(parsed)) return true;
  if (allowed.localhost) {
    const { protocol, hostname } = new URL(parsed);
    return protocol === "http:" && LOCAL.has(hostname);
  }
  return false;
}

let cached: AllowedOrigins | null = null;

/** The origins allowed for this deployment, from its environment. */
export function siteOrigins(): AllowedOrigins {
  cached ??= allowedOrigins({
    siteUrl: SITE_URL,
    vercelUrl: process.env.VERCEL_URL,
    vercelBranchUrl: process.env.VERCEL_BRANCH_URL,
    development: process.env.NODE_ENV === "development",
  });
  return cached;
}
