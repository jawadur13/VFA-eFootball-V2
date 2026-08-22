import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Minimal .env.local loader (no dependency).
 *
 * Values already present in `process.env` win, so CI and shell overrides work.
 * Supports `KEY=value`, `#` comments, blank lines, and quoted values.
 */
export function loadEnv(relativePath = "../../.env.local") {
  const path = fileURLToPath(new URL(relativePath, import.meta.url));
  let raw = "";
  try {
    raw = readFileSync(path, "utf8");
  } catch {
    return process.env; // no file — rely on the process environment
  }

  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
  return process.env;
}

/** Read required vars, exiting with a clear message when any are missing. */
export function requireEnv(...keys) {
  const missing = keys.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    console.error(`Missing in .env.local: ${missing.join(", ")}`);
    process.exit(1);
  }
  return Object.fromEntries(keys.map((k) => [k, process.env[k]]));
}
