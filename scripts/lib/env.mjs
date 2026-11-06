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

/**
 * Project refs that are production. A script pointed at one of these must be
 * told twice (`--apply --production`) before it writes.
 *
 * `codumhpwmlmweptbessv` is the live project. The old `fejkpnhyefdexttgeaba`
 * is inactive, so it is not listed.
 */
export const PRODUCTION_REFS = ["codumhpwmlmweptbessv"];

/** The production ref a connection string names, or null. */
export function productionRefIn(...values) {
  for (const value of values) {
    if (!value) continue;
    const hit = PRODUCTION_REFS.find((ref) => String(value).includes(ref));
    if (hit) return hit;
  }
  return null;
}

/**
 * Refuse to write to production by accident.
 *
 * Call it right after `loadEnv()`. It looks at `NEXT_PUBLIC_SUPABASE_URL` and
 * `SUPABASE_DB_URL` (the migrator connects by the latter), and when either
 * names a production project it exits unless both `--apply` and `--production`
 * were passed. Anything else — a local stack, a branch database — passes
 * untouched.
 *
 * A run that cannot write does not need the flags, but only the script knows
 * which of its flags really stop it writing, so each call site names them:
 * `readOnly` lists the flags that script honours as "look, do not write"
 * (`["--dry"]`, `["--status"]`); a script that is dry until told otherwise names
 * the flag that turns writing on in `optIn` (`["--commit"]`) and leaves it off.
 * A flag the script ignores must not be listed - it would wave a real write
 * through. Both default to empty, so the default is to guard.
 *
 * Returns true when the script may carry on. `env` and `argv` are injectable so
 * the rule can be tested without touching the process.
 */
export function assertSafeTarget({
  optIn = [],
  readOnly = [],
  argv = process.argv.slice(2),
  env = process.env,
  exit = (code) => process.exit(code),
} = {}) {
  const has = (flag) => argv.includes(flag);
  if (readOnly.some(has)) return true;
  if (optIn.length > 0 && !optIn.some(has)) return true;

  const ref = productionRefIn(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_DB_URL);
  if (!ref) return true;
  if (has("--apply") && has("--production")) {
    console.warn(`WARNING: writing to the PRODUCTION project (${ref}).`);
    return true;
  }
  console.error(
    `Refusing to write: this points at the production project (${ref}).\n` +
      "Point .env.local at a local or branch database, or, if you really mean it,\n" +
      "add both --apply and --production.",
  );
  exit(1);
  return false;
}
