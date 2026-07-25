/**
 * Seed the initial VFA admin account.
 *
 * Creates an auth user (email pre-confirmed) and a matching `profiles` row
 * with role = 'admin'. Idempotent: re-running updates the existing user.
 *
 * Usage: node scripts/seed-admin.mjs
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from .env.local.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

// --- minimal .env.local loader (no extra deps) -----------------------------
function loadEnv(path) {
  const env = {};
  try {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  } catch {
    // ignore; fall back to process.env
  }
  return env;
}

const fileEnv = loadEnv(fileURLToPath(new URL("../.env.local", import.meta.url)));
const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || fileEnv.NEXT_PUBLIC_SUPABASE_URL;
const SECRET_KEY =
  process.env.SUPABASE_SECRET_KEY || fileEnv.SUPABASE_SECRET_KEY;

const ADMIN_EMAIL = "admin@vfa.com";
const ADMIN_PASSWORD = "Vfa1234efootball";
const ADMIN_NAME = "VFA Admin";

if (!SUPABASE_URL || !SECRET_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUserByEmail(email) {
  // Paginate through users to find an existing match (small user base).
  let page = 1;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const match = data.users.find((u) => u.email === email);
    if (match) return match;
    if (data.users.length < 200) return null;
    page += 1;
  }
}

async function main() {
  let user = await findUserByEmail(ADMIN_EMAIL);

  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;
    user = data.user;
    console.log("Created auth user:", user.id);
  } else {
    console.log("Auth user already exists:", user.id);
  }

  const { error: upsertErr } = await admin.from("profiles").upsert(
    {
      id: user.id,
      role: "admin",
      display_name: ADMIN_NAME,
    },
    { onConflict: "id" },
  );
  if (upsertErr) throw upsertErr;

  console.log(`Admin ready: ${ADMIN_EMAIL} (role=admin)`);
}

main().catch((err) => {
  console.error("Seed failed:", err.message ?? err);
  process.exit(1);
});
